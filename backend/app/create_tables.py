from app import models  # noqa: F401  (loads the table classes)
from app.database import Base, engine

Base.metadata.create_all(engine)
print("Tables created")