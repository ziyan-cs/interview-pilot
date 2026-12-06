import json
import httpx
from pydantic import ValidationError
from app import config

class ModelError(Exception):
    pass

def generate(prompt, payload, schema):
    if not config.API_KEY or not config.MODEL:
        raise ModelError('DeepSeek 配置不完整，请检查 API key 和模型名称')
    serialized = json.dumps(payload, ensure_ascii=False)
    # UTF-8 字节数是保守的 token 上界；超限显式失败，不静默删掉回答证据。
    if len(prompt.encode('utf-8')) + len(serialized.encode('utf-8')) > 100_000:
        raise ModelError('面试上下文超过安全预算，已保留全部原始记录；请结束本次长会话或缩短后续回答')
    max_tokens = 8192 if schema.__name__ == 'Evaluation' else (4096 if schema.__name__ in ('FreeReply','CoachReply') else 2048)
    request = {'model': config.MODEL, 'messages': [{'role':'system','content':prompt}, {'role':'user','content':serialized}], 'response_format':{'type':'json_object'}, 'stream':False, 'max_tokens': max_tokens}
    for attempt in range(2):
        try:
            response = httpx.post(config.BASE_URL.rstrip('/') + '/chat/completions', headers={'Authorization':f'Bearer {config.API_KEY}'}, json=request, timeout=config.REQUEST_TIMEOUT)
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
