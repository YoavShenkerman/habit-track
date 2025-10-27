from fastapi import FastAPI
from backend.routers import auth, habits


app = FastAPI()

app.include_router(auth.router)
app.include_router(habits.router)
