from sqlalchemy import create_engine, text, inspect
from backend.database.database import Base, engine

# 1️⃣ מחיקה בטוחה של כל הטבלאות ב-public
print("Deleting all tables...")
with engine.connect() as conn:
    conn.execute(text("""
        DO $$ DECLARE
            r RECORD;
        BEGIN
            FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
                EXECUTE 'DROP TABLE IF EXISTS public.' || quote_ident(r.tablename) || ' CASCADE';
            END LOOP;
        END $$;
    """))
    conn.commit()

# בדיקה אחרי מחיקה
inspector = inspect(engine)
print("Tables after deletion:", inspector.get_table_names(schema='public'))

print("Database Deletion completed successfully!")
