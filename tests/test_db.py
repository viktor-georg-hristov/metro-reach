from sqlalchemy import create_engine, text

engine = create_engine('postgresql+pg8000://postgres:dev@localhost:5432/metro_test')

def test_db_connection():
    with engine.connect() as conn:
        answer = conn.execute(text("SELECT 1")).scalar()
        assert answer == 1