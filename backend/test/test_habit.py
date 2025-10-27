import requests

token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJleHAiOjE3NjE2MDY0NTh9.3cT0p_iuE2pu6WZNWhqx2blyulWiXW_T7rPVmYEOeWM"
headers = {"Authorization": f"Bearer {token}"}
#data = {"name": "Exercise", "unit": "minutes", "target": 30}

response = requests.get("http://127.0.0.1:8000/habits/", headers=headers)
print(response.json())



