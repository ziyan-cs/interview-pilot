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


def test_model_raw_label_is_kept_without_interpretation(monkeypatch,tmp_path):
    (tmp_path/'model.int8.onnx').touch(); (tmp_path/'tokens.txt').touch()
    class Result:
        text='你好'; emotion='<|HAPPY|>'
    class Stream:
        result=Result()
        def accept_waveform(self,rate,samples): pass
    class Model:
        def create_stream(self): return Stream()
        def decode_stream(self,stream): pass
    monkeypatch.setattr(voice,'MODEL_DIR',tmp_path)
    monkeypatch.setattr(voice,'_model',Model())
    text,metrics=voice.transcribe(make_wav())
    assert text=='你好' and metrics['emotion']['raw_label']=='<|HAPPY|>'
    assert metrics['emotion']['status']=='unavailable'
    assert metrics['confidence']['status']=='unavailable'
    assert voice.confirmed_observation(text,text,metrics)['emotion']['raw_label']=='<|HAPPY|>'


def test_complete_voice_flow_and_failure_recovery(client,monkeypatch):
    from app import llm
    from app.schemas import Advice
    from tests.test_interview import fake
    state={'answer_fail':True,'report_fail':True}
    def controlled(prompt,payload,schema):
        if schema is Advice:
            if state['answer_fail']:
                state['answer_fail']=False
                raise llm.ModelError('模拟回答生成超时')
            return Advice(action='next')
        if state['report_fail']:
            state['report_fail']=False
            raise llm.ModelError('模拟报告生成超时')
        return fake(prompt,payload,schema)
    def transcribe(data):
        metrics=voice.decode_wav(data)[1]
        metrics['emotion'].update({'model':'SenseVoiceSmall INT8','raw_label':'<|NEUTRAL|>'})
        return '测试回答',metrics
    monkeypatch.setattr(llm,'generate',controlled)
    monkeypatch.setattr(voice,'transcribe',transcribe)
    session=create(client,'web'); iid=session['id']
    for n in range(4):
        q=session['current_question_id']
        p=client.post(f'/api/v1/interviews/{iid}/transcriptions',data={'question_id':q},files={'audio':('a.wav',make_wav(),'audio/wav')})
        assert p.status_code==201
        payload={'request_id':f'voice-{n}','question_id':q,'text':'人工确认的答案','transcription_id':p.json()['id']}
        result=client.post(f'/api/v1/interviews/{iid}/answers',json=payload)
        if n==0:
            assert result.status_code==503
            persisted=client.get(f'/api/v1/interviews/{iid}').json()
            assert len([m for m in persisted['messages'] if m['speaker']=='student'])==1
            result=client.post(f'/api/v1/interviews/{iid}/answers',json=payload)
        assert result.status_code==200, result.text
        session=result.json()
    assert session['status']=='completed'
    assert client.post(f'/api/v1/interviews/{iid}/finish').status_code==503
    assert client.get(f'/api/v1/interviews/{iid}/report').json()['status']=='failed'
    report=client.post(f'/api/v1/interviews/{iid}/report/retry')
    assert report.status_code==200
    details=report.json()['report']
    answer_ids={m['id'] for m in session['messages'] if m['speaker']=='student'}
    assert len(details['voice_observations'])==4
    assert {v['message_id'] for v in details['voice_observations']}==answer_ids
    assert all(set(details[k]['evidence_ids']) <= answer_ids for k in ('technical_correctness','depth','logic','relevance','expression'))
    assert all(v['emotion']['status']=='unavailable' and v['emotion']['raw_label']=='<|NEUTRAL|>' for v in details['voice_observations'])
    assert any(h['id']==iid for h in client.get('/api/v1/interviews',params={'role_id':'web'}).json())
    assert any(p['interview_id']==iid for p in client.get('/api/v1/growth',params={'role_id':'web'}).json()['points'])
