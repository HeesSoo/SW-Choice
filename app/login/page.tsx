'use client';

import { useState } from 'react';
import { PageLayout } from '@/components/PageLayout';
import { Spinner } from '@/components/Spinner';
import axios from '@/lib/axios';

export default function PurchasePage() {
  const [id, setId] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loading, setLoading] = useState(false);

  if (loading) {
    return (
      <PageLayout>
        <Spinner />
      </PageLayout>
    );
  }

  const handleInputLogin = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
        handleLogin();
    }
  }

  const handleLogin = async () => {
    setLoading(true);
    try {
        const res = await axios.post('/login', { id: id, password: password });
        console.log('Login Response >>>> ', res);
        if (res?.data) {
            // 서버에서 설정한 쿠키가 반영되도록 window.location 사용
            window.location.href = '/';
        }
    } catch (err) {
        // alert(err?.message);
        console.error('err >>> ', err);
        setLoading(false);
    }
  }

  return (
    <PageLayout>
      <div className="min-h-screen bg-g50 flex items-center justify-center">
            <div className="w-full max-w-[480px] bg-white rounded-lg shadow-lg p-12">
                {/* Logo */}
                {/* <div className="flex justify-center mb-8">
                    <Logo width={120} height={40} />
                </div> */}

                {/* Title */}
                <h1 className="text-title font-semibold text-g950 text-center mb-2">Admin Login</h1>
                <p className="text-base text-g400 text-center mb-12">관리자 페이지에 로그인하세요</p>

                {/* Login Form */}
                <div className="space-y-6">
                    {/* Id Input */}
                    <div className="relative">
                        {!id && (
                            <div className="text-base text-g400 absolute top-[50%] left-[4px] translate-y-[-50%] pointer-events-none">
                                아이디 <span className="text-ePrimary">*</span>
                            </div>
                        )}
                        <input
                            className="w-full h-[46px] border-0 border-b border-g200 pl-[4px] text-base focus:outline-none focus:border-ePrimary transition-colors"
                            value={id}
                            onKeyDown={handleInputLogin}
                            onChange={(e) => setId(e.target.value)}
                        />
                    </div>

                    {/* Password Input */}
                    <div className="relative">
                        {!password && (
                            <div className="text-base text-g400 absolute top-[50%] left-[4px] translate-y-[-50%] pointer-events-none">
                                비밀번호 <span className="text-ePrimary">*</span>
                            </div>
                        )}
                        <input
                            className="w-full h-[46px] border-0 border-b border-g200 pl-[4px] text-base focus:outline-none focus:border-ePrimary transition-colors"
                            type="password"
                            value={password}
                            onKeyDown={handleInputLogin}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>

                    {/* Login Button */}
                    <div className="pt-4">
                        <button
                            onClick={handleLogin}
                            className={`w-full justify-center text-lg inline-flex items-center px-5 py-3 font-bold rounded-xl shadow-lg transition-all duration-200 transform ${
                                'text-white bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 shadow-blue-500/50 hover:scale-105 cursor-pointer'
                            }`}
                            >
                            로그인
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </PageLayout>
  );
}
