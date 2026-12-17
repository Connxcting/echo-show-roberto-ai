"""Checks the newest-movie sensor for the Echo home screen. Run: pytest ha-config/

The family sees this poster, so only movies rated PG-13 or lower may show, and unrated ones
(home videos, missing metadata) are skipped too (design 2026-12-16-idle-home-screen).
"""
import json
import pathlib

import jinja2
import yaml

HERE = pathlib.Path(__file__).parent

# Query string after "<jellyfin base>/Items?". Copied into secrets.yaml (jellyfin_newest_movie_url)
# at deploy, so the LAN address never lands in this public repo.
NEWEST_MOVIE_QUERY = ("IncludeItemTypes=Movie&Recursive=true&SortBy=DateCreated&SortOrder=Descending"
                      "&Limit=10&MaxOfficialRating=PG-13&Fields=OfficialRating,ProductionYear")


class SecretLoader(yaml.SafeLoader):
    pass


SecretLoader.add_constructor("!secret", lambda loader, node: f"<secret {loader.construct_scalar(node)}>")


def movie_rest():
    cfg = yaml.load((HERE / "home_screen_config.yaml").read_text(), Loader=SecretLoader)
    (rest,) = cfg["rest"]
    (sensor,) = rest["sensor"]
    return rest, sensor


def render(template, items):
    env = jinja2.Environment()
    return env.from_string(template).render(value_json={"Items": items}).strip()


def test_resource_uses_secrets_only():
    rest, sensor = movie_rest()
    assert rest["resource"] == "<secret jellyfin_newest_movie_url>"
    assert rest["headers"]["Authorization"] == "<secret jellyfin_ha_auth>"
    assert sensor["unique_id"] == "jarvis_newest_movie"


def test_query_is_newest_family_safe_movie():
    for part in ("IncludeItemTypes=Movie", "Recursive=true", "SortBy=DateCreated",
                 "SortOrder=Descending", "Limit=10", "MaxOfficialRating=PG-13"):
        assert part in NEWEST_MOVIE_QUERY


def test_movie_template_picks_first_rated():
    _, sensor = movie_rest()
    sintel = {"Name": "Sintel", "OfficialRating": "PG", "Id": "abc", "ProductionYear": 2010}
    assert render(sensor["value_template"], [sintel]) == "Sintel"


def test_keeps_item_list_for_the_card():
    _, sensor = movie_rest()
    # REST sensors have no attribute templates, so the card picks the safe movie from this list
    assert sensor["json_attributes"] == ["Items"]


def test_movie_template_skips_unrated():
    _, sensor = movie_rest()
    home_video = {"Name": "Home video", "Id": "x1"}
    blank = {"Name": "Blank", "OfficialRating": "", "Id": "x2"}
    rated = {"Name": "Rated", "OfficialRating": "PG-13", "Id": "x3", "ProductionYear": 2024}
    assert render(sensor["value_template"], [home_video, blank, rated]) == "Rated"


def test_movie_template_none_when_nothing_safe():
    _, sensor = movie_rest()
    assert render(sensor["value_template"], []) == "none"
    assert render(sensor["value_template"], [{"Name": "U", "Id": "1"}]) == "none"


if __name__ == "__main__":
    print(json.dumps(NEWEST_MOVIE_QUERY))
