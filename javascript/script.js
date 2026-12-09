// V Gordner
// Last update: 12/08

document.addEventListener('DOMContentLoaded', async () => {
    // 1. MOBILE NAV
    const hamburger = document.getElementById('hamburger');
    const navLinks = document.getElementById('nav-links');

    if (hamburger && navLinks) {
        hamburger.addEventListener('click', () => {
            navLinks.classList.toggle('active');
            const isExpanded = navLinks.classList.contains('active');
            hamburger.setAttribute('aria-expanded', isExpanded);
        });
    }

    // 1B. SHOW / HIDE PASSWORD TOGGLE (account.html)
    const togglePasswordBtn = document.getElementById('toggle-password-btn');
    const newPasswordInput = document.getElementById('account-new-password');

    if (togglePasswordBtn && newPasswordInput) {
        togglePasswordBtn.addEventListener('click', () => {
            const isHidden = newPasswordInput.type === 'password';
            newPasswordInput.type = isHidden ? 'text' : 'password';
            togglePasswordBtn.textContent = isHidden ? 'Hide' : 'Show';
        });
    }

    // 2. AUTH HELPER
    const authMessage = document.getElementById('auth-message');

    function showMessage(text, isError = true) {
        if (!authMessage) return;
        authMessage.textContent = text;
        authMessage.style.color = isError ? '#e85d75' : '#2e7d32';
    }

    // 3. SIGN UP LOGIC (signup.html)
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('email').value.trim().toLowerCase();
            const password = document.getElementById('password').value;
            const password2 = document.getElementById('password2').value;

            if (password !== password2) {
                showMessage('Passwords do not match. Please try again.');
                return;
            }

            const displayName = email.split('@').at(0);

            const { data, error } = await db.auth.signUp({
                email: email,
                password: password,
                options: {
                    data: {
                        name: displayName,
                        avatar: 'images/circle-user.png'
                    }
                }
            });

            if (error) {
                showMessage(error.message);
            } else {
                showMessage('Account created! Redirecting...', false);
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 800);
            }
        });
    }

    // 4. LOG IN LOGIC (login.html)
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (typeof db === 'undefined') {
                showMessage('Database connection missing. Check your script tags.');
                console.error('db is undefined. Verify CDN URL and supabase-config.js');
                return;
            }

            const email = document.getElementById('email').value.trim().toLowerCase();
            const password = document.getElementById('password').value;

            const { data, error } = await db.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (error) {
                console.error('Supabase login error:', error);
                showMessage(error.message);
            } else {
                const name = data.user.user_metadata?.name || email.split('@').at(0);
                showMessage(`Welcome back, ${name}!`, false);
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 800);
            }
        });
    }
    // 5. UPDATE NAVBAR & ACCOUNT PAGE ONCE SUPABASE IS READY
    async function initUserSession() {
        if (typeof db === 'undefined') return;
        const { data } = await db.auth.getUser();
        const currentUser = data?.user || null;

        function updateNavbarProfile(user) {
            if (!user || !navLinks) return;
            const name = user.user_metadata?.name || user.email.split('@').at(0);
            const userAvatar = user.user_metadata?.avatar || 'images/circle-user.png';
            const navItem = navLinks.querySelector('a[href="login.html"], a[href="account.html"]');
            if (navItem) {
                navItem.innerHTML = `Hi, ${name} <img src="${userAvatar}" alt="user">`;
                navItem.href = 'account.html';
            }
        }

        if (currentUser) {
            updateNavbarProfile(currentUser);
        }

        // 6. ACCOUNT PAGE LOGIC (account.html)
        const accountForm = document.getElementById('account-form');
        if (accountForm) {
            if (!currentUser) {
                window.location.href = 'login.html';
                return;
            }

            const currentName = currentUser.user_metadata?.name || currentUser.email.split('@').at(0);
            const currentAvatar = currentUser.user_metadata?.avatar || 'images/circle-user.png';

            const greeting = document.getElementById('account-greeting');
            const emailDisplay = document.getElementById('account-email-display');
            const nameInput = document.getElementById('account-name');
            const avatarImg = document.getElementById('account-avatar-img');
            const avatarInput = document.getElementById('avatar-input');

            if (greeting) greeting.textContent = `Welcome, ${currentName}`;
            if (emailDisplay) emailDisplay.textContent = currentUser.email;
            if (nameInput) nameInput.value = currentName;
            if (avatarImg) avatarImg.src = currentAvatar;

            // Avatar resizing & saving to Supabase user_metadata
            if (avatarInput) {
                avatarInput.addEventListener('change', (e) => {
                    const file = e.target.files.item(0);
                    if (!file) return;

                    const reader = new FileReader();
                    reader.onload = (event) => {
                        const img = new Image();
                        img.onload = async () => {
                            const canvas = document.createElement('canvas');
                            const maxSize = 200;
                            let width = img.width;
                            let height = img.height;

                            if (width > height) {
                                if (width > maxSize) {
                                    height *= maxSize / width;
                                    width = maxSize;
                                }
                            } else {
                                if (height > maxSize) {
                                    width *= maxSize / height;
                                    height = maxSize;
                                }
                            }

                            canvas.width = width;
                            canvas.height = height;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, width, height);

                            const resizedDataUrl = canvas.toDataURL('image/jpeg', 0.85);

                            const { data, error } = await db.auth.updateUser({
                                data: { avatar: resizedDataUrl }
                            });

                            if (!error) {
                                if (avatarImg) avatarImg.src = resizedDataUrl;
                                updateNavbarProfile(data.user);
                                showMessage('Profile photo updated!', false);
                            } else {
                                showMessage(error.message);
                            }
                        };
                        img.src = event.target.result;
                    };
                    reader.readAsDataURL(file);
                });
            }

            // Update Display Name (#account-form)
            accountForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const updatedName = nameInput.value.trim();

                const { data, error } = await db.auth.updateUser({
                    data: { name: updatedName }
                });

                if (error) {
                    showMessage(error.message);
                } else {
                    if (greeting) greeting.textContent = `Welcome, ${updatedName}`;
                    updateNavbarProfile(data.user);
                    showMessage('Display name saved!', false);
                }
            });

            // Update Password (#password-form)
            const passwordForm = document.getElementById('password-form');
            if (passwordForm && newPasswordInput) {
                passwordForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const newPassword = newPasswordInput.value;

                    const { error } = await db.auth.updateUser({
                        password: newPassword
                    });

                    if (error) {
                        showMessage(error.message);
                    } else {
                        newPasswordInput.value = '';
                        showMessage('Password updated successfully!', false);
                    }
                });
            }

            // Log out button
            const logoutBtn = document.getElementById('logout-btn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', async () => {
                    await db.auth.signOut();
                    window.location.href = 'login.html';
                });
            }
        }
    }

    // Run immediately if db is already loaded, otherwise wait for 'supabaseReady'
    if (typeof db !== 'undefined') {
        initUserSession();
    } else {
        window.addEventListener('supabaseReady', initUserSession);
    }
});
