from tests.test_interview import client


def test_api_errors_do_not_fall_back_to_html(client):
    response = client.get('/api/v1/no-such-endpoint')
    assert response.status_code == 404
    assert 'application/json' in response.headers['content-type']
