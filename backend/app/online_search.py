"""可选的公开技术资料检索；绝不发送学生回答。"""
import hashlib
import html
import httpx
from app import config


def search(role_id, question, limit=2):
    if not config.ONLINE_SEARCH:
        return []
    # 前端岗位优先 Mozilla 官方文档；搜索接口变化或无结果时回退社区。
    if role_id == 'web':
        try:
            response = httpx.get('https://developer.mozilla.org/api/v1/search', params={
                'q': question[:256], 'locale': 'en-US', 'size': min(limit, 3),
            }, timeout=3.0, follow_redirects=False)
            response.raise_for_status()
            results = []
            for item in response.json().get('documents', []):
                path = item.get('mdn_url', '')
                title = str(item.get('title', ''))[:500]
                if not title or not path.startswith('/en-US/docs/'):
                    continue
                url = 'https://developer.mozilla.org' + path
                results.append({'id': 'online-' + hashlib.sha256(url.encode()).hexdigest()[:20],
                    'role_id': role_id, 'title': title, 'tags': [],
                    'content': str(item.get('summary', ''))[:1200], 'source_type': 'mdn',
                    'source': url, 'score': 0})
            if results:
                return results
        except (httpx.HTTPError, ValueError, TypeError, AttributeError):
            pass
    # 固定服务、固定站点、有限结果；查询只取题库文本，不拼接会话输入。
    try:
        response = httpx.get('https://api.stackexchange.com/2.3/search/advanced', params={
            'site': 'stackoverflow', 'q': question[:256], 'tagged': 'c++' if role_id == 'cpp' else 'javascript',
            'accepted': 'True', 'sort': 'relevance', 'pagesize': min(limit, 3),
        }, timeout=3.0, follow_redirects=False)
        response.raise_for_status()
        data = response.json()
        results = []
        for item in data.get('items', []):
            url = item.get('link', '')
            title = html.unescape(item.get('title', ''))[:500]
            if not title or not url.startswith('https://stackoverflow.com/questions/'):
                continue
            results.append({'id': 'online-' + hashlib.sha256(url.encode()).hexdigest()[:20],
                'role_id': role_id, 'title': title, 'tags': [], 'content': title,
                'source_type': 'stack_overflow', 'source': url, 'score': 0})
        return results
    except (httpx.HTTPError, ValueError, TypeError, AttributeError):
        return []
