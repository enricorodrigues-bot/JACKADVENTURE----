/* ---------- Módulo de Autenticação (MySQL via PHP) ---------- */
const Auth = (() => {
  function init() {
    const authOverlay = document.getElementById('auth-overlay');
    const mainMenu = document.getElementById('menu');
    const logoutButton = document.getElementById('global-logout');
    if (logoutButton) logoutButton.classList.add('hidden');

    // Força a exigir login sempre que a página for aberta/recarregada
    if (typeof DB !== 'undefined' && DB.setCurrentUser) {
      DB.setCurrentUser(null);
    }

    if (authOverlay) {
      authOverlay.classList.remove('hidden');
    }
    if (mainMenu) {
      mainMenu.classList.add('hidden');
    }

    const formLogin = document.getElementById('form-login');
    const formRegister = document.getElementById('form-register');
    const linkRegister = document.getElementById('link-to-register');
    const linkLogin = document.getElementById('link-to-login');

    // Alternar para a tela de Cadastro ao clicar em "Cadastre-se aqui"
    if (linkRegister) {
      linkRegister.addEventListener('click', (e) => {
        e.preventDefault();
        if (formLogin) formLogin.classList.add('hidden');
        if (formRegister) formRegister.classList.remove('hidden');
        hideMessages();
      });
    }

    // Alternar para a tela de Login ao clicar em "Fazer Login"
    if (linkLogin) {
      linkLogin.addEventListener('click', (e) => {
        e.preventDefault();
        if (formRegister) formRegister.classList.add('hidden');
        if (formLogin) formLogin.classList.remove('hidden');
        hideMessages();
      });
    }

    // Ação do formulário de Login
    if (formLogin) {
      formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();
        const usernameInput = document.getElementById('login-username').value.trim();
        const passwordInput = document.getElementById('login-password').value;

        if (!usernameInput || !passwordInput) {
          showMessage('auth-error', 'Por favor, preencha todos os campos.');
          return;
        }

        try {
          const response = await fetch('api.php?action=login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: usernameInput, password: passwordInput })
          });

          const data = await response.json();

          if (data.success) {
            if (typeof DB !== 'undefined' && DB.setCurrentUser) DB.setCurrentUser(data.user);
            showMessage('auth-success', `Bem-vindo, ${data.user.username}! Entrando no jogo...`);

            setTimeout(() => {
              if (authOverlay) authOverlay.classList.add('hidden');
              if (mainMenu) mainMenu.classList.remove('hidden');
              if (logoutButton) logoutButton.classList.remove('hidden');
            }, 800);
          } else {
            showMessage('auth-error', data.message || 'Usuário ou senha incorretos.');
          }
        } catch (err) {
          showMessage('auth-error', 'Erro ao conectar ao MySQL. Abra via http://localhost/ e ligue Apache/MySQL no XAMPP.');
        }
      });
    }

    // Ação do formulário de Cadastro (Envia diretamente para a tabela users no MySQL)
    if (formRegister) {
      formRegister.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('reg-username').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const password = document.getElementById('reg-password').value;

        if (!username || !email || !password) {
          showMessage('auth-error', 'Preencha todos os campos.');
          return;
        }

        if (password.length < 6) {
          showMessage('auth-error', 'A senha deve ter no mínimo 6 caracteres.');
          return;
        }

        try {
          const response = await fetch('api.php?action=register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
          });

          const data = await response.json();

          if (data.success) {
            if (typeof DB !== 'undefined' && DB.setCurrentUser) DB.setCurrentUser(data.user);
            showMessage('auth-success', 'Usuário cadastrado com sucesso no MySQL! Liberando o jogo...');

            setTimeout(() => {
              if (authOverlay) authOverlay.classList.add('hidden');
              if (mainMenu) mainMenu.classList.remove('hidden');
              if (logoutButton) logoutButton.classList.remove('hidden');
            }, 1000);
          } else {
            showMessage('auth-error', data.message || 'Erro ao cadastrar.');
          }
        } catch (err) {
          showMessage('auth-error', 'Erro ao conectar ao MySQL. Abra via http://localhost/ e ligue Apache/MySQL no XAMPP.');
        }
      });
    }

    // Botão global: encerra a sessão sem alterar o núcleo do jogo.
    if (logoutButton) {
      logoutButton.addEventListener('click', async () => {
        try {
          if (typeof G !== 'undefined' && typeof DB !== 'undefined' && G.player &&
              ['playing', 'pause', 'shop'].includes(G.mode)) {
            await DB.save(G, G.slot);
          }
        } catch (err) { console.warn('Falha ao salvar antes de sair:', err); }

        if (typeof DB !== 'undefined' && DB.setCurrentUser) DB.setCurrentUser(null);
        if (typeof G !== 'undefined') {
          G.mode = 'menu';
          G.activeShop = null;
          G.respawning = 0;
          ['enemies', 'bullets', 'eBullets', 'particles', 'pickups', 'floatTexts'].forEach(key => {
            if (Array.isArray(G[key])) G[key].length = 0;
          });
        }
        if (typeof input !== 'undefined') {
          input.up = input.down = input.left = input.right = input.firing = false;
        }
        ['menu', 'saves', 'shop', 'death', 'pause', 'gameover', 'victory'].forEach(id => {
          document.getElementById(id)?.classList.add('hidden');
        });
        document.getElementById('hud')?.classList.add('hidden');
        document.getElementById('banner')?.classList.add('hidden');
        if (mainMenu) mainMenu.classList.add('hidden');
        if (authOverlay) authOverlay.classList.remove('hidden');
        logoutButton.classList.add('hidden');
        document.getElementById('form-login')?.classList.remove('hidden');
        document.getElementById('form-register')?.classList.add('hidden');
        hideMessages();
      });
    }
  }

  function showMessage(elementId, text) {
    hideMessages();
    const el = document.getElementById(elementId);
    if (el) {
      el.textContent = text;
      el.classList.remove('hidden');
    }
  }

  function hideMessages() {
    document.getElementById('auth-error')?.classList.add('hidden');
    document.getElementById('auth-success')?.classList.add('hidden');
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => {
  Auth.init();
});