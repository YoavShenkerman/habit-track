from fastapi import FastAPI
from backend.routers import auth, habits, groups


app = FastAPI()

app.include_router(auth.router)
app.include_router(habits.router)
app.include_router(groups.router)

