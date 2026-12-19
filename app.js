import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabase-config.js';
import { GOOGLE_APPS_SCRIPT_URL } from './rsvp-config.js';

const cover = document.querySelector('#invitation-cover');
const openButton = document.querySelector('#open-invitation');
const quickNav = document.querySelector('.quick-nav');
const rsvpForm = document.querySelector('#rsvp-form');
const rsvpSubmit = document.querySelector('#rsvp-submit');
const rsvpStatus = document.querySelector('#rsvp-status');
const rsvpFrame = document.querySelector('#rsvp-response');
const rsvpRequestId = document.querySelector('#rsvp-request-id');
const attendanceSelect = document.querySelector('#rsvp-attendance');
const attendeesContainer = document.querySelector('#rsvp-attendees');
const attendeesInput = document.querySelector('#rsvp-count');
const giftDialog = document.querySelector('#gift-dialog');
const form = document.querySelector('#guestbook-form');
const submitButton = form.querySelector('button[type="submit"]');
const statusMessage = document.querySelector('#guestbook-status');
const messagesList = document.querySelector('#guestbook-messages');
const isConfigured =
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('YOUR_PROJECT_REF') &&
    SUPABASE_PUBLISHABLE_KEY !== 'YOUR_SUPABASE_PUBLISHABLE_KEY';
const isRsvpConfigured =
    GOOGLE_APPS_SCRIPT_URL.startsWith('https://script.google.com/macros/s/') &&
    GOOGLE_APPS_SCRIPT_URL.endsWith('/exec');
const messagesEndpoint = `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/wedding_messages`;
let pendingRsvpRequestId = null;
let rsvpTimeoutId = null;

function setRsvpStatus(message, state) {
    rsvpStatus.textContent = message;
    rsvpStatus.dataset.state = state || '';
}

function updateAttendeeField() {
    const isAttending = attendanceSelect.value === 'Hadir';
    attendeesContainer.hidden = !isAttending;
    attendeesInput.required = isAttending;
    attendeesInput.disabled = !isAttending;
    attendeesInput.value = isAttending ? '1' : '0';
}

attendanceSelect.addEventListener('change', updateAttendeeField);
updateAttendeeField();

if (isRsvpConfigured) {
    rsvpForm.action = GOOGLE_APPS_SCRIPT_URL;
    rsvpSubmit.disabled = false;
    setRsvpStatus('Konfirmasi Anda akan dicatat di Google Sheets.');
} else {
    setRsvpStatus('Belum terhubung. Admin perlu memasang Web App URL di rsvp-config.js.');
}

rsvpForm.addEventListener('submit', (event) => {
    if (pendingRsvpRequestId) {
        event.preventDefault();
        return;
    }

    if (!isRsvpConfigured) {
        event.preventDefault();
        setRsvpStatus('Google Sheets belum terhubung. Lengkapi URL Apps Script di rsvp-config.js.', 'error');
        return;
    }

    pendingRsvpRequestId =
        window.crypto && window.crypto.randomUUID
            ? window.crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    rsvpRequestId.value = pendingRsvpRequestId;
    rsvpSubmit.disabled = true;
    setRsvpStatus('Mengirim konfirmasi…');

    rsvpTimeoutId = window.setTimeout(() => {
        if (!pendingRsvpRequestId) {
            return;
        }
        pendingRsvpRequestId = null;
        rsvpSubmit.disabled = false;
        setRsvpStatus('Belum menerima hasil dari Google Sheets. Periksa deployment sebelum mencoba lagi.', 'error');
    }, 20000);
});

window.addEventListener('message', (event) => {
    if (
        event.source !== rsvpFrame.contentWindow ||
        !event.data ||
        event.data.type !== 'wedding-rsvp-result' ||
        event.data.requestId !== pendingRsvpRequestId
    ) {
        return;
    }

    window.clearTimeout(rsvpTimeoutId);
    pendingRsvpRequestId = null;
    rsvpSubmit.disabled = false;

    if (event.data.ok) {
        rsvpForm.reset();
        updateAttendeeField();
        setRsvpStatus('Konfirmasi kehadiran berhasil dicatat. Terima kasih!', 'success');
    } else {
        setRsvpStatus(event.data.message || 'Konfirmasi gagal disimpan. Periksa pengaturan Google Sheets.', 'error');
    }
});

document.querySelector('#open-gift').addEventListener('click', () => {
    giftDialog.showModal();
});

document.querySelector('#close-gift').addEventListener('click', () => {
    giftDialog.close();
});

function enableScrollReveals() {
    const targets = document.querySelectorAll(
        '.container .hero, .container .quick-nav, .container main > section, .container footer',
    );
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
        return;
    }

    document.body.classList.add('reveal-ready');
    const observer = new IntersectionObserver(
        (entries, currentObserver) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    currentObserver.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.12, rootMargin: '0px 0px -32px 0px' },
    );

    targets.forEach((target) => {
        target.classList.add('reveal-item');
        observer.observe(target);
    });
}

openButton.addEventListener('click', () => {
    cover.classList.add('is-opening');
    cover.setAttribute('aria-hidden', 'true');
    quickNav.removeAttribute('aria-hidden');
    document.body.classList.remove('invitation-closed');
    document.body.classList.add('invitation-open');
    enableScrollReveals();
    openButton.disabled = true;

    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;
    window.setTimeout(() => {
        cover.hidden = true;
        document.querySelector('#top').focus({ preventScroll: true });
    }, delay);
});

function setStatus(message, state) {
    statusMessage.textContent = message;
    statusMessage.dataset.state = state || '';
}

function renderMessage(message) {
    const item = document.createElement('li');
    const card = document.createElement('article');
    const name = document.createElement('h3');
    const date = document.createElement('time');
    const text = document.createElement('p');
    const createdAt = new Date(message.created_at);

    item.className = 'message-card';
    name.textContent = message.name;
    date.dateTime = message.created_at;
    date.textContent = new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(createdAt);
    text.textContent = message.message;
    card.append(name, date, text);
    item.append(card);
    return item;
}

async function loadMessages() {
    setStatus('Memuat ucapan…');
    const response = await fetch(
        `${messagesEndpoint}?select=name,message,created_at&order=created_at.desc&limit=50`,
        {
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
            },
        },
    );

    if (!response.ok) {
        throw new Error(`Gagal memuat ucapan (HTTP ${response.status}).`);
    }

    const messages = await response.json();
    if (!Array.isArray(messages)) {
        throw new Error('Data ucapan dari Supabase tidak valid.');
    }

    messagesList.replaceChildren(...messages.map(renderMessage));
    setStatus(messages.length ? 'Terima kasih telah berbagi doa.' : 'Jadilah yang pertama mengirimkan ucapan.');
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!isConfigured) {
        setStatus('Buku tamu belum terhubung. Lengkapi URL dan publishable key di supabase-config.js.', 'error');
        return;
    }

    const name = form.elements.namedItem('name').value.trim();
    const message = form.elements.namedItem('message').value.trim();
    if (!name || !message) {
        setStatus('Isi nama dan ucapan sebelum mengirim.', 'error');
        return;
    }

    submitButton.disabled = true;
    setStatus('Mengirim ucapan…');

    try {
        const response = await fetch(`${messagesEndpoint}?select=name,message,created_at`, {
            method: 'POST',
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
                'Content-Type': 'application/json',
                Prefer: 'return=representation',
            },
            body: JSON.stringify({ name, message }),
        });

        if (!response.ok) {
            throw new Error(`Gagal mengirim ucapan (HTTP ${response.status}).`);
        }

        const [savedMessage] = await response.json();
        if (!savedMessage) {
            throw new Error('Ucapan terkirim, tetapi tidak ada data balasan dari Supabase.');
        }

        messagesList.prepend(renderMessage(savedMessage));
        form.reset();
        setStatus('Ucapan berhasil dikirim. Terima kasih!', 'success');
    } catch (error) {
        console.error('Guestbook request failed:', error);
        setStatus(`${error.message} Periksa koneksi dan pengaturan Supabase.`, 'error');
    } finally {
        submitButton.disabled = false;
    }
});

if (isConfigured) {
    loadMessages().catch((error) => {
        console.error('Guestbook load failed:', error);
        setStatus(`${error.message} Periksa konfigurasi dan kebijakan Supabase.`, 'error');
    });
} else {
    submitButton.disabled = true;
    setStatus('Buku tamu belum terhubung. Lengkapi URL dan publishable key di supabase-config.js.');
}
