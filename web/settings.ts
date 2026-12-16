interface PublicConfig {
  authRequired: boolean;
}

interface ChannelResponse {
  name: string;
  registered: boolean;
  followMessage: string;
  subMessage: string;
}

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id} element`);
  return found as T;
}

const channelForm = el<HTMLFormElement>('channel-form');
const settingsForm = el<HTMLFormElement>('settings-form');
const channelInput = el<HTMLInputElement>('channel');
const followInput = el<HTMLInputElement>('followMessage');
const subInput = el<HTMLInputElement>('subMessage');
const tokenInput = el<HTMLInputElement>('token');
const status = el<HTMLParagraphElement>('status');
const overlayLink = el<HTMLParagraphElement>('overlay-link');
const overlayUrl = el<HTMLAnchorElement>('overlay-url');

let currentChannel = '';

const config = (await (await fetch('/api/config')).json()) as PublicConfig;
el('token-label').hidden = !config.authRequired;

function showOverlayLink(name: string): void {
  const url = new URL(`/${name}`, window.location.origin).href;
  overlayUrl.href = url;
  overlayUrl.textContent = url;
  overlayLink.hidden = false;
}

channelForm.addEventListener('submit', (event) => {
  event.preventDefault();
  void (async () => {
    overlayLink.hidden = true;
    const response = await fetch(`/api/channels/${encodeURIComponent(channelInput.value.trim())}`);
    if (!response.ok) {
      settingsForm.hidden = true;
      status.textContent = 'Invalid channel name';
      return;
    }
    const channel = (await response.json()) as ChannelResponse;
    currentChannel = channel.name;
    followInput.value = channel.followMessage;
    subInput.value = channel.subMessage;
    settingsForm.hidden = false;
    status.textContent = channel.registered ? `Loaded ${channel.name}` : `${channel.name} is new`;
    if (channel.registered) showOverlayLink(channel.name);
  })();
});

settingsForm.addEventListener('submit', (event) => {
  event.preventDefault();
  void (async () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.authRequired) headers.Authorization = `Bearer ${tokenInput.value}`;
    const response = await fetch(`/api/channels/${encodeURIComponent(currentChannel)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ followMessage: followInput.value, subMessage: subInput.value }),
    });
    if (!response.ok) {
      const body = (await response.json()) as { error?: string };
      status.textContent = `Could not save: ${body.error ?? response.statusText}`;
      return;
    }
    status.textContent = `Saved ${currentChannel}`;
    showOverlayLink(currentChannel);
  })();
});
