import io
import math
import struct
import wave
import pytest
from app import main, voice
from tests.test_interview import client, create, submit


def make_wav():
    out=io.BytesIO()
    with wave.open(out,'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(16000)
        samples=[int(10000*math.sin(2*math.pi*440*i/16000)) for i in range(16000)]
        f.writeframes(struct.pack('<'+'h'*len(samples),*samples))
    return out.getvalue()


def test_voice_preview_confirmation_report(client, monkeypatch):
    monkeypatch.setattr(voice,'transcribe',lambda data: ('识别的文字',voice.decode_wav(data)[1]))
    interview=create(client); iid=interview['id']; q=interview['current_question_id']
    r=client.post(f'/api/v1/interviews/{iid}/transcriptions',data={'question_id':q},files={'audio':('answer.wav',make_wav(),'audio/wav')})
    assert r.status_code==201,r.text
    preview=r.json(); assert preview['requires_confirmation'] and preview['text']=='识别的文字'
    before=client.get(f'/api/v1/interviews/{iid}').json()
    assert not any(m['speaker']=='student' for m in before['messages'])
    body={'question_id':q,'request_id':'voice-1','text':'确认后的文字','transcription_id':preview['id']}
    answer=client.post(f'/api/v1/interviews/{iid}/answers',json=body)
    assert answer.status_code==200,answer.text
    assert client.post(f'/api/v1/interviews/{iid}/answers',json=body).json()==answer.json()
    report=client.post(f'/api/v1/interviews/{iid}/finish').json()['report']
    observed=report['voice_observations'][0]
    assert observed['transcript_edited'] and observed['emotion']['status']=='unavailable'
    assert observed['clarity']['status']=='unavailable' and observed['duration_seconds']==1.0
    assert observed['message_id'] in [m['id'] for m in answer.json()['messages'] if m['speaker']=='student']


def test_voice_validation_and_binding(client, monkeypatch):
    monkeypatch.setattr(voice,'transcribe',lambda data: ('文本',voice.decode_wav(data)[1]))
    first=create(client); second=create(client)
    upload=lambda session,data: client.post(f"/api/v1/interviews/{session['id']}/transcriptions",data={'question_id':session['current_question_id']},files={'audio':('x.wav',data,'audio/wav')})
    assert upload(first,b'not wav').status_code==422
    record=upload(first,make_wav()).json()
    bad=client.post(f"/api/v1/interviews/{second['id']}/answers",json={'question_id':second['current_question_id'],'request_id':'wrong','text':'文本','transcription_id':record['id']})
    assert bad.status_code==409
    text_only=submit(client,second,'plain'); assert text_only.status_code==200
    assert client.post(f"/api/v1/interviews/{second['id']}/finish").json()['report']['voice_observations']==[]


def test_audio_pause_and_silence():
    out=io.BytesIO(); rate=16000
    tone=[int(12000*math.sin(2*math.pi*440*i/rate)) for i in range(rate//2)]
    values=tone+[0]*int(rate*0.6)+tone
    with wave.open(out,'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(rate)
        f.writeframes(struct.pack('<'+'h'*len(values),*values))
    _,stats=voice.decode_wav(out.getvalue())
    assert stats['internal_pause_count']==1
    assert 0.5 <= stats['internal_pause_seconds'] <= 0.7
    silent=io.BytesIO()
    with wave.open(silent,'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(rate); f.writeframes(bytes(rate*2))
    with pytest.raises(voice.VoiceError): voice.decode_wav(silent.getvalue())


def test_voice_unavailable(client,monkeypatch):
    def unavailable(data): raise voice.VoiceUnavailable('模型不存在')
    monkeypatch.setattr(voice,'transcribe',unavailable)
    s=create(client)
    result=client.post(f"/api/v1/interviews/{s['id']}/transcriptions",data={'question_id':s['current_question_id']},files={'audio':('x.wav',make_wav(),'audio/wav')})
    assert result.status_code==503 and result.json()['error']['code']=='audio_unavailable'
