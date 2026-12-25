// v1.227.0: "Esqueci minha senha" existe só em Entrar, embaixo do campo de senha,
// e aponta para quem de fato troca a senha. Rodar: node --test "tests/*.regression.mjs"
import assert from 'node:assert/strict';
const { renderAuthScreen } = await import('../appfutebol_run/js/modules/auth/auth.view.js');

const entrar = renderAuthScreen({ authMode: 'login' });
const campo = entrar.indexOf('id="login-password"');
const link = entrar.indexOf('Esqueci minha senha');
assert.ok(campo > 0 && link > campo && link < entrar.indexOf('type="submit"'), 'fica entre o campo e o botão Entrar');
assert.match(entrar, /Resetar senha/);
assert.match(entrar, /mailto:suporte@convocados\.app\.br/);
assert.match(entrar, /auth-tab is-active" type="button" data-auth-mode="login"/);
assert.ok(!renderAuthScreen({ authMode: 'register' }).includes('Esqueci minha senha'));
console.log('OK — entrada.');
