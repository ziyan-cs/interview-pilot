from tests.test_interview import client

def test_openapi_groups_examples_and_errors(client):
    spec=client.get('/openapi.json').json()
    operations={ (method,path):operation for path,methods in spec['paths'].items() for method,operation in methods.items() }
    tags={tag for operation in operations.values() for tag in operation.get('tags',[])}
    assert tags=={'健康检查','岗位','面试','面试官','语音','报告','知识库','知识工作台','成长','系统设置','题库','训练教练'}
    assert ('get','/api/v1/interviewers') in operations
    assert ('post','/api/v1/interviewers') in operations
    answer=operations[('post','/api/v1/interviews/{iid}/answers')]
    assert {'404','409','422','503'} <= set(answer['responses'])
    assert spec['components']['schemas']['AnswerIn']['examples'][0]['request_id']=='answer-001'
    upload=operations[('post','/api/v1/interviews/{iid}/transcriptions')]
    assert upload['summary']=='本地转写并返回待确认文本' and 'multipart/form-data' in upload['requestBody']['content']
    assert '413' in upload['responses']
    assert spec['components']['schemas']['GrowthOut']['properties']['points']
