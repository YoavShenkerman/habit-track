import requests

token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJleHAiOjE3NjE2MDMzMTd9.zzJZDWn-nfyUOLl0eGyYw7HA2GVHh68JpU9YpL1T_-s"
headers = {"Authorization": f"Bearer {token}"}
#data = {"name": "Exercise", "unit": "minutes", "target": 30}

response = requests.get("http://127.0.0.1:8000/habits/", headers=headers)
print(response.json())



