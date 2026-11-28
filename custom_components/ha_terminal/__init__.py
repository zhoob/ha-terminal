"""HA Terminal: a Home Assistant dashboard that works like a modern terminal and code editor.

Adding the integration puts a "Terminal" item in the sidebar. The dashboard runs in its own frame and uses the
signed-in user's existing connection, so there's nothing to configure. It reads state and only controls devices the
user allows in its own Settings -> Permissions; it changes nothing else in Home Assistant.
"""

from __future__ import annotations

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import DOMAIN, PANEL_ELEMENT, PANEL_ICON, PANEL_TITLE, PANEL_URL, STATIC_URL, VERSION

FRONTEND_DIR = Path(__file__).parent / "frontend"


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Serve the dashboard and add it to the sidebar."""
    # A static path can only be registered once per run, so remember it across reloads of the entry.
    if not hass.data.get(DOMAIN):
        await hass.http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL, str(FRONTEND_DIR), cache_headers=False)]
        )
        hass.data[DOMAIN] = True

    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL,
        webcomponent_name=PANEL_ELEMENT,
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        # The version makes browsers fetch the new build after an update.
        module_url=f"{STATIC_URL}/ha-terminal.js?v={VERSION}",
        embed_iframe=True,
        require_admin=False,
    )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Take the sidebar item away again."""
    frontend.async_remove_panel(hass, PANEL_URL)
    return True
