const form = document.querySelector('#join');
const status = document.querySelector('#status');
const dialog = document.querySelector('#invite');
const link = document.querySelector('#link');
const shareStatus = document.querySelector('#share-status');
const submit = form.querySelector('button');
const ref = new URLSearchParams(location.search).get('ref');
if (/^[a-f0-9]{20}$/.test(ref ?? '')) {
  submit.textContent = 'Join the beta with a friend ↗';
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  submit.disabled = true;
  status.textContent = 'Joining…';
  try {
    const response = await fetch('signup', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({email: form.email.value, ref, source: new URLSearchParams(location.search).get('utm_source'), consent: form.consent.checked}),
    });
    if (!response.ok) throw new Error();
    const {code} = await response.json();
    status.textContent = 'Check your inbox when beta invitations open. Save your invite link to share it again.';
    if (!code) return;
    link.value = new URL('?ref=' + code, location.href).href;
    shareStatus.textContent = '';
    dialog.showModal();
  } catch {
    status.textContent = 'Could not join right now. Please try again.';
  } finally {
    submit.disabled = false;
  }
});
document.querySelector('#share').addEventListener('click', async () => {
  try {
    if (navigator.share) {
      await navigator.share({title:'Join my 2027 Tracker beta round', url:link.value});
    } else {
      await navigator.clipboard.writeText(link.value);
      shareStatus.textContent = 'Invite link copied.';
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
    link.select();
    shareStatus.textContent = 'Copy the selected invite link.';
  }
});

