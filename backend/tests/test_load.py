from tests.helpers import at_the_same_time


def test_a_crowd_does_not_freeze_the_app(client, make_user):
    user = make_user("riya")

    # More requests than database connections and worker threads combined
    codes = at_the_same_time(
        [lambda: client.get("/holds/me", headers=user)] * 150
    )

    assert codes == [200] * 150
