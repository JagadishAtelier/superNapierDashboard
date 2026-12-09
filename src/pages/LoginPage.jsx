import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeClosed } from 'lucide-react';
import toast from 'react-hot-toast';
import { loginUser } from '../api/authApi';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);

  const validateEmail = (value) => {
    const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    setEmailError(isValid ? '' : 'Enter a valid email address');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!isValid) {
      setEmailTouched(true);
      setEmailError('Enter a valid email address');
      return;
    }

    setLoading(true);
    try {
      const data = await loginUser({ email, password });

      if (data?.user?.role === 'admin' && data?.token) {
        localStorage.setItem('token', data.token);
        toast.success('Logged in successfully');
        navigate('/', { replace: true });
      } else {
        localStorage.removeItem('token');
        toast.error('Access denied. Only admins can access this portal.');
      }
    } catch (err) {
      toast.error(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };



  return (
    <div className="flex min-h-screen">
      {/* Left side image */}
      <div
        className="hidden md:flex w-1/2 bg-cover bg-center bg-[#0a2613]"
        style={{ backgroundImage: `url('/login-side.png')` }}
      ></div>

      {/* Right side form */}
      <div className="flex w-full md:w-1/2 justify-center items-center p-8 bg-[#fafcf8]">
        <div className="max-w-md w-full">
          <h2 className="text-3xl font-semibold text-center mb-6 text-[#1b5e20]">Welcome Back</h2>
          <form onSubmit={handleSubmit} className="space-y-5 px-5">
            <div>
              <label className="block mb-1">Email</label>
              <input
                type="email"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#42427d94] focus:border-[#42427D]"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => {
                  setEmailTouched(true);
                  validateEmail(email);
                }}
                required
              />
              {emailTouched && emailError && <p className="text-sm text-red-400 mt-2">{emailError}</p>}
            </div>

            <div className="relative">
              <label className="block mb-1">Password</label>
              <input
                type={showPassword ? 'text' : 'password'}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#42427d94] focus:border-[#42427D]"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <span
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-10 cursor-pointer text-gray-500"
              >
                {showPassword ? <Eye size={18} /> : <EyeClosed size={18} />}
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#1b5e20] hover:bg-[#144718] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-md transition-colors"
            >
              {loading ? "Logging in..." : "Login"}
            </button>

            <p className="text-center text-sm text-[#280a03]">
              Forgot your password?{" "}
              <Link to="/forgot-password" className="text-[#1b5e20] font-medium hover:underline">
                Reset here
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
