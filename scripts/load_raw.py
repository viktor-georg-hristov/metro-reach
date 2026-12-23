import pandas as pd
from sqlalchemy import create_engine

tables = ['agency', 'calendar_dates','routes', 'stop_times', 'stops', 'trips']


engine = create_engine('postgresql+pg8000://postgres:dev@localhost:5432/metro')


for table in tables:
    df = pd.read_csv(f"C:/Users/User/metro-reach/data/raw/gtfs_sofia/2026-12-21/{table}.txt",dtype=str)
    df.to_sql(table, con=engine, if_exists='replace', index=False, schema='raw', method='multi', chunksize=1000)
    print(table, len(df))
