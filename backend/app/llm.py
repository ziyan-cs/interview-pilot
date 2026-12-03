import json
import httpx
from pydantic import ValidationError
from app import config

class ModelError(Exception):
    pass

def generate(prompt, payload, schema):
    if not config.API_KEY or not config.MODEL:
        raise ModelError('DeepSeek 配置不完整，请检查 API key 和模型名称')
    request = {'model': config.MODEL, 'messages': [{'role':'system','content':prompt}, {'role':'user','content':json.dumps(payload, ensure_ascii=False)}], 'response_format':{'type':'json_object'}, 'stream':False}
    for attempt in range(2):
        try:
            response = httpx.post(config.BASE_URL.rstrip('/') + '/chat/completions', headers={'Authorization':f'Bearer {config.API_KEY}'}, json=request, timeout=60)
            if response.status_code in (401,403): raise ModelError('DeepSeek 鉴权失败')
            if response.status_code == 429 or response.status_code >= 500:
                if attempt == 0: continue
                raise ModelError('DeepSeek 限流或服务暂不可用')
            response.raise_for_status()
            result = response.json()['choices'][0]
            if result.get('finish_reason') == 'length': raise ModelError('模型输出被截断')
            content = result['message']['content']
            if not content or not content.strip(): raise ModelError('模型返回空内容')
            try: return schema.model_validate_json(content)
            except ValidationError as exc: raise ModelError('模型输出格式或字段无效') from exc
        except (httpx.TimeoutException, httpx.NetworkError) as exc:
            if attempt == 0: continue
            raise ModelError('模型网络错误或请求超时') from exc
        except (httpx.HTTPStatusError, ValueError, KeyError, IndexError, TypeError) as exc:
            raise ModelError('模型接口返回异常') from exc
    raise ModelError('模型服务暂不可用')
