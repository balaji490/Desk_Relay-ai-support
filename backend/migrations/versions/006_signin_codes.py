"""One outstanding email challenge per account."""
from alembic import op
from db import SigninCode

revision="006"
down_revision="005"

def upgrade():
    SigninCode.__table__.create(op.get_bind(),checkfirst=True)

def downgrade():
    SigninCode.__table__.drop(op.get_bind(),checkfirst=True)
