"""Adding HA Terminal from Settings -> Devices & services: one click, nothing to fill in."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN


class HaTerminalConfigFlow(ConfigFlow, domain=DOMAIN):
    """Confirm, then add the Terminal to the sidebar."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(title="HA Terminal", data={})
        return self.async_show_form(step_id="user")
