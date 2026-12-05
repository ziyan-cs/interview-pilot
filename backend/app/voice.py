"""本地 WAV 转写及可解释的音量统计；不保存或上传音频。"""
import io
import re
import threading
import wave
from pathlib import Path
from app.config import ROOT, CONFIG

def compatible_model_dir(path):
    target=Path(path).expanduser()
    if target.resolve()==(ROOT/'.models'/'sensevoice').resolve():
        return ROOT/'resources'/'models'/'sensevoice'
    return target

MODEL_DIR = compatible_model_dir(CONFIG.get('ASR_MODEL_DIR') or ROOT / 'resources' / 'models' / 'sensevoice')
MAX_BYTES = 24 * 1024 * 1024
MAX_SECONDS = 120
_model = None
_lock = threading.Lock()

def set_model_dir(path):
    global MODEL_DIR, _model
    with _lock:
        target=compatible_model_dir(path)
        if target != MODEL_DIR:
            MODEL_DIR=target
            _model=None

class VoiceError(Exception):
    pass

class VoiceUnavailable(VoiceError):
    pass


def decode_wav(data):
    # 初版只接收线性 PCM WAV；限制大小、时长和采样率，避免不受控解码。
    import numpy as np
    if not data or len(data) > MAX_BYTES:
        raise VoiceError('音频为空或超过 24 MiB')
    try:
        with wave.open(io.BytesIO(data), 'rb') as wav:
            channels, width, rate, count = wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes()
            if channels not in (1, 2) or width != 2 or wav.getcomptype() != 'NONE' or rate not in (16000, 22050, 24000, 44100, 48000):
                raise VoiceError('请上传 16 位 PCM WAV，单声道或双声道，采样率 16、22.05、24、44.1 或 48 kHz')
            duration = count / rate
            if duration < 0.5 or duration > MAX_SECONDS:
                raise VoiceError('音频时长需介于 0.5 秒和 120 秒')
            raw = wav.readframes(count)
            if len(raw) != count * channels * width:
                raise VoiceError('WAV 数据不完整')
    except (wave.Error, EOFError, ValueError) as exc:
        raise VoiceError('无法读取 WAV 音频') from exc
    original = np.frombuffer(raw, dtype='<i2').reshape(-1, channels).astype(np.float32) / 32768
    mono = original.mean(axis=1)
    # 能量仅用于观察录音和估算静音，不等同于语音活动检测或表达质量。
    frame = max(1, int(rate * 0.03)); complete = len(mono) // frame
    rms = np.sqrt(np.mean(mono[:complete*frame].reshape(complete, frame)**2, axis=1))
    active = rms >= 0.01
    if not active.any(): raise VoiceError('未检测到足够音量，请检查麦克风')
    first, last = np.flatnonzero(active)[[0, -1]]
    silence = ~active[first:last+1]
    runs=[]; length=0
    for value in silence:
        if value: length += 1
        elif length:
            if length * 0.03 >= 0.5: runs.append(length * 0.03)
            length = 0
    if length * 0.03 >= 0.5: runs.append(length * 0.03)
    metrics={'duration_seconds':round(duration,2), 'non_silent_seconds':round(float(active.sum()) * 0.03,2),
             'internal_pause_count':len(runs), 'internal_pause_seconds':round(sum(runs),2),
             'clipped_sample_fraction':round(float(np.mean(np.abs(original) >= 0.99)),4),
             'method':'30 毫秒帧 RMS 阈值 0.01，区间内低于阈值至少 0.5 秒计为停顿；噪声会影响结果',
             'clarity':{'status':'unavailable','reason':'音量及削波不能证明语音清晰度'},
             'confidence':{'status':'unavailable','reason':'无法从单次语音可靠推断自信程度'},
             'emotion':{'status':'unavailable','reason':'原始模型标签未经充分验证，不能作为实际情绪判断'}}
    if rate != 16000:
        target = int(round(len(mono) * 16000 / rate))
        mono = np.interp(np.arange(target, dtype=np.float64) * rate / 16000, np.arange(len(mono)), mono).astype(np.float32)
    return mono, metrics


def transcribe(data):
    global _model
    samples, metrics = decode_wav(data)
    try:
        import sherpa_onnx
        if not (MODEL_DIR/'model.int8.onnx').is_file() or not (MODEL_DIR/'tokens.txt').is_file():
            raise VoiceUnavailable('本地 SenseVoice 模型不存在，请按 README 配置')
        # 单进程串行使用推理器；不把音频写入数据库或模型服务。
        with _lock:
            if _model is None:
                _model = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=str(MODEL_DIR/'model.int8.onnx'),tokens=str(MODEL_DIR/'tokens.txt'),num_threads=4,language='zh',use_itn=True)
            stream = _model.create_stream()
            stream.accept_waveform(16000, samples)
            _model.decode_stream(stream)
            result = stream.result
            text = result.text.strip()
            raw_emotion = getattr(result, 'emotion', None)
            metrics['emotion'].update({'model':'SenseVoiceSmall INT8', 'raw_label':str(raw_emotion) if raw_emotion else None, 'interpretation':'仅为模型输出，不能用于推断真实情绪或自信程度'})
    except VoiceError: raise
    except (ImportError, OSError, RuntimeError) as exc:
        raise VoiceUnavailable('本地语音识别引擎不可用，请检查依赖和模型文件') from exc
    if not text: raise VoiceError('没有识别到文字，请重录或改用文字回答')
    return text, metrics


def confirmed_observation(text, preview_text, metrics):
    # 每分钟字符数仅描述已确认文字相对录音总长的比例，不等于音节或口语速度。
    units = len(re.findall(r'[\u4e00-\u9fff]', text))
    duration = metrics['duration_seconds']
    return {**metrics, 'confirmed_han_characters':units,
            'han_characters_per_minute':round(units*60/duration,1) if duration and units else None,
            'rate_method':'确认文本中的汉字数除以整段录音时长，包含停顿；英文不计入',
            'transcript_edited':text != preview_text,
            'notice':'仅供练习参考；不能从音量、停顿或模型标签推断自信程度或真实情绪。'}
