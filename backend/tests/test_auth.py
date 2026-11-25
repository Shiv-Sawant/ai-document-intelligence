import uuid

import pytest


@pytest.mark.asyncio
async def test_register_and_login(client):
    email = f"test_{uuid.uuid4().hex}@example.com"
    password = "TestPassword123!"

    register_response = await client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": password,
        },
    )

    assert register_response.status_code in (200, 201), (register_response.text,)

    login_response = await client.post(
        "/api/auth/login",
        json={
            "email": email,
            "password": password,
        },
    )

    assert login_response.status_code == 200, (login_response.text,)
    
    token = login_response.json()['access_token']
    assert token
    
    me_response = await client.get(
        '/api/auth/me',
        headers={
            'Authorization':f'Bearer {token}'
        }
    )
    
    assert me_response.status_code == 200, (me_response.text,)
    
    assert me_response.json()['email'] == email


@pytest.mark.asyncio
async def test_me_without_token(client):
    response = await client.get('/api/auth/me')
    
    assert response.status_code == 401