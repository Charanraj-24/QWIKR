// LOGIN COMPONENT UPDATES
// Replace the login screen section in your App.js with this

import { authAPI } from './api';

// Add these new state variables at the top of your component:
const [isRegistering, setIsRegistering] = useState(false);
const [email, setEmail] = useState('');
const [loginError, setLoginError] = useState('');
const [loginLoading, setLoginLoading] = useState(false);

// Replace the handleLogin function:
const handleLogin = async (e) => {
  e.preventDefault();
  setLoginError('');
  setLoginLoading(true);
  
  const username = e.target.username.value.trim();
  const password = e.target.password.value;
  
  try {
    const data = await authAPI.login(username, password);
    setUser(data.user);
    await loadProgress(data.user.id);
    console.log('✅ Login successful:', data.user.username);
  } catch (error) {
    console.error('Login error:', error);
    setLoginError(error.message);
  } finally {
    setLoginLoading(false);
  }
};

// Add new handleRegister function:
const handleRegister = async (e) => {
  e.preventDefault();
  setLoginError('');
  setLoginLoading(true);
  
  const username = e.target.username.value.trim();
  const emailValue = e.target.email.value.trim();
  const password = e.target.password.value;
  const confirmPassword = e.target.confirmPassword?.value;
  
  // Validation
  if (password.length < 6) {
    setLoginError('Password must be at least 6 characters');
    setLoginLoading(false);
    return;
  }
  
  if (password !== confirmPassword) {
    setLoginError('Passwords do not match');
    setLoginLoading(false);
    return;
  }
  
  try {
    const data = await authAPI.register(username, emailValue, password);
    setUser(data.user);
    console.log('✅ Registration successful:', data.user.username);
  } catch (error) {
    console.error('Registration error:', error);
    setLoginError(error.message);
  } finally {
    setLoginLoading(false);
  }
};

// UPDATED LOGIN/REGISTER SCREEN JSX
// Replace the entire login screen section with this:

if (!user) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8 bg-slate-800/50 backdrop-blur-xl p-8 rounded-2xl border border-purple-500/20 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-purple-500/50">
            <Brain className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
            LearnFlow AI
          </h2>
          <p className="mt-2 text-slate-400 font-medium">
            {isRegistering ? 'Create Your Account' : 'Transform PDFs into Interactive Learning'}
          </p>
        </div>
        
        {loginError && (
          <div className="bg-red-500/10 border border-red-500/50 rounded-xl p-3 text-red-400 text-sm">
            {loginError}
          </div>
        )}
        
        <form 
          onSubmit={isRegistering ? handleRegister : handleLogin} 
          className="mt-8 space-y-4"
        >
          <div>
            <input
              type="text"
              name="username"
              placeholder="Username"
              className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
              required
              disabled={loginLoading}
            />
          </div>
          
          {isRegistering && (
            <div>
              <input
                type="email"
                name="email"
                placeholder="Email"
                className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                required
                disabled={loginLoading}
              />
            </div>
          )}
          
          <div>
            <input
              type="password"
              name="password"
              placeholder="Password"
              className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
              required
              disabled={loginLoading}
              minLength={6}
            />
          </div>
          
          {isRegistering && (
            <div>
              <input
                type="password"
                name="confirmPassword"
                placeholder="Confirm Password"
                className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                required
                disabled={loginLoading}
                minLength={6}
              />
            </div>
          )}
          
          <button
            type="submit"
            disabled={loginLoading}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white px-6 py-3 rounded-xl font-bold hover:from-purple-700 hover:to-pink-700 transform hover:scale-105 transition-all shadow-lg shadow-purple-500/50 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            {loginLoading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                {isRegistering ? 'Creating Account...' : 'Logging In...'}
              </div>
            ) : (
              isRegistering ? 'Create Account' : 'Sign In'
            )}
          </button>
        </form>
        
        <div className="text-center">
          <button
            onClick={() => {
              setIsRegistering(!isRegistering);
              setLoginError('');
            }}
            className="text-purple-400 hover:text-purple-300 text-sm transition-colors"
            disabled={loginLoading}
          >
            {isRegistering 
              ? 'Already have an account? Sign In' 
              : "Don't have an account? Register"}
          </button>
        </div>
      </div>
    </div>
  );
}
