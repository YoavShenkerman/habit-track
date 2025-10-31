import requests

token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJleHAiOjE3NjE5MzQwNjZ9.a4KTI6iY6MVgPxAkHh0VowK-UQsJ6x5l2-8tVeh-hak"
headers = {"Authorization": f"Bearer {token}"}

#data = {"name": "Exercise", "unit": "minutes", "target": 30}
#response = requests.post("http://127.0.0.1:8000/habits/",json=data, headers=headers)

data = {
    "name": "MyGroup",
    "habit_name": "Read",
    "habit_unit": "minutes",
    "habit_target": 30
}
response = requests.post("http://127.0.0.1:8000/groups/", json=data, headers=headers)

print(response.status_code)

print(response.json())



