from logging.config import fileConfig

from alembic import context

from backend.database.base import Base
from backend.database.connection import engine

from backend.models.patient import Patient
from backend.models.user import User


config = context.config

# if config.config_file_name is not None:
#    fileConfig(config.config_file_name)


target_metadata = Base.metadata

from backend.models import (
    Patient,
    User,
    Doctor,
    Schedule,
    Registration,
    Queue,
    Visit,
    AuditLog
)

def run_migrations_offline():

    url = engine.url.render_as_string(
        hide_password=False
    )

    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={
            "paramstyle": "named"
        },
        compare_type=True
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():

    with engine.connect() as connection:

        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():

    run_migrations_offline()

else:

    run_migrations_online()