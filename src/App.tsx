/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  ShoppingBag, 
  Wallet, 
  CheckCircle2, 
  AlertCircle, 
  Plus, 
  ArrowRight,
  History,
  LayoutGrid,
  Settings,
  User,
  ShieldCheck,
  Package,
  LogOut,
  Lock,
  UserPlus,
  LogIn
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Service {
  id: number;
  name: string;
  charge: number;
  description: string;
  category: string;
}

interface Order {
  id: number;
  service_name: string;
  amount: number;
  timestamp: string;
  username?: string;
}

interface UserData {
  id: number;
  username: string;
  role: string;
  balance: number;
}

export default function App() {
  const [user, setUser] = useState<UserData | null>(null);
  const [balance, setBalance] = useState<number>(0);
  const [services, setServices] = useState<Service[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserData[]>([]);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [isAdminView, setIsAdminView] = useState(false);
  const [adminTab, setAdminTab] = useState<'orders' | 'users'>('orders');
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authForm, setAuthForm] = useState({ username: '', password: '' });
  const [addBalanceForm, setAddBalanceForm] = useState({ username: '', amount: 0 });

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        fetchInitialData();
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error("Auth check failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchInitialData = async () => {
    try {
      const [servicesRes, balanceRes, ordersRes] = await Promise.all([
        fetch('/api/services'),
        fetch('/api/user/balance'),
        fetch('/api/orders/user')
      ]);
      
      if (servicesRes.ok) setServices(await servicesRes.json());
      if (balanceRes.ok) {
        const data = await balanceRes.json();
        setBalance(data.balance);
      }
      if (ordersRes.ok) setOrders(await ordersRes.json());
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  };

  const fetchAdminOrders = async () => {
    try {
      const res = await fetch('/api/admin/orders');
      if (res.ok) {
        const data = await res.json();
        setAdminOrders(data);
      }
    } catch (error) {
      console.error("Error fetching admin orders:", error);
    }
  };

  const fetchAdminUsers = async () => {
    try {
      const res = await fetch('/api/admin/users');
      if (res.ok) {
        const data = await res.json();
        setAdminUsers(data);
      }
    } catch (error) {
      console.error("Error fetching admin users:", error);
    }
  };

  useEffect(() => {
    if (isAdminView && user?.role === 'admin') {
      if (adminTab === 'orders') fetchAdminOrders();
      else fetchAdminUsers();
    }
  }, [isAdminView, user, adminTab]);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/signup';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm)
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
        fetchInitialData();
        setNotification({ message: `${authMode === 'login' ? 'লগইন' : 'সাইনআপ'} সফল হয়েছে!`, type: 'success' });
      } else {
        setNotification({ message: data.error || 'ব্যর্থ হয়েছে।', type: 'error' });
      }
    } catch (error) {
      setNotification({ message: 'সার্ভার ত্রুটি।', type: 'error' });
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setIsAdminView(false);
    setNotification({ message: 'লগআউট সফল হয়েছে।', type: 'success' });
  };

  const handleOrder = async (service: Service) => {
    if (balance >= service.charge) {
      try {
        const response = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serviceId: service.id,
            serviceName: service.name,
            amount: service.charge
          })
        });
        
        const data = await response.json();
        
        if (response.ok) {
          setBalance(data.balance);
          const ordersRes = await fetch('/api/orders/user');
          if (ordersRes.ok) setOrders(await ordersRes.json());
          
          setNotification({
            message: `${service.name} অর্ডার সফল হয়েছে!`,
            type: 'success'
          });
        } else {
          setNotification({ message: data.error || 'অর্ডার ব্যর্থ হয়েছে।', type: 'error' });
        }
      } catch (error) {
        setNotification({ message: 'অর্ডার করতে সমস্যা হয়েছে।', type: 'error' });
      }
    } else {
      setNotification({ message: 'আপনার ব্যালেন্স পর্যাপ্ত নয়।', type: 'error' });
    }
  };

  const handleAdminAddBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/admin/add-balance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addBalanceForm)
      });
      if (response.ok) {
        setNotification({ message: `${addBalanceForm.username} এর অ্যাকাউন্টে ৳${addBalanceForm.amount} যোগ করা হয়েছে।`, type: 'success' });
        setAddBalanceForm({ username: '', amount: 0 });
        fetchAdminUsers();
      } else {
        const data = await response.json();
        setNotification({ message: data.error || 'ব্যর্থ হয়েছে।', type: 'error' });
      }
    } catch (error) {
      console.error("Error adding balance:", error);
    }
  };

  const getServiceIcon = (category: string) => {
    switch (category) {
      case 'Development': return <LayoutGrid className="w-6 h-6" />;
      case 'Design': return <CheckCircle2 className="w-6 h-6" />;
      case 'Marketing': return <ArrowRight className="w-6 h-6" />;
      case 'Writing': return <History className="w-6 h-6" />;
      default: return <Settings className="w-6 h-6" />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f5f5]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md bg-white rounded-[32px] shadow-2xl border border-black/5 p-8"
        >
          <div className="flex flex-col items-center mb-8">
            <div className="bg-emerald-500 p-4 rounded-2xl text-white mb-4">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">ServiceHub</h1>
            <p className="text-gray-500 text-sm mt-1">
              {authMode === 'login' ? 'আপনার অ্যাকাউন্টে লগইন করুন' : 'নতুন অ্যাকাউন্ট তৈরি করুন'}
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-400 ml-1">ইউজারনেম</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input 
                  type="text" 
                  required
                  className="w-full bg-gray-50 border border-black/5 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                  placeholder="আপনার নাম"
                  value={authForm.username}
                  onChange={e => setAuthForm({...authForm, username: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-400 ml-1">পাসওয়ার্ড</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input 
                  type="password" 
                  required
                  className="w-full bg-gray-50 border border-black/5 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                  placeholder="••••••••"
                  value={authForm.password}
                  onChange={e => setAuthForm({...authForm, password: e.target.value})}
                />
              </div>
            </div>

            <button 
              type="submit"
              className="w-full bg-black text-white py-4 rounded-2xl font-bold hover:bg-gray-800 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {authMode === 'login' ? <LogIn className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
              {authMode === 'login' ? 'লগইন করুন' : 'সাইনআপ করুন'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-black/5 text-center">
            <button 
              onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
              className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 transition-colors"
            >
              {authMode === 'login' ? 'নতুন অ্যাকাউন্ট তৈরি করতে চান? সাইনআপ করুন' : 'ইতিমধ্যে অ্যাকাউন্ট আছে? লগইন করুন'}
            </button>
          </div>
        </motion.div>
        
        {/* Notification in Auth Screen */}
        <AnimatePresence>
          {notification && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100]"
            >
              <div className={`flex items-center gap-3 px-6 py-4 rounded-2xl shadow-xl border ${
                notification.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
              }`}>
                {notification.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                <span className="font-medium">{notification.message}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] font-sans text-[#1a1a1a]">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-black/5 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="bg-emerald-500 p-2 rounded-xl text-white">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">ServiceHub</h1>
          </div>
          
          <div className="flex items-center gap-4">
            {user.role === 'admin' && (
              <button 
                onClick={() => setIsAdminView(!isAdminView)}
                className={`flex items-center gap-2 px-4 py-2 rounded-2xl transition-all ${
                  isAdminView ? 'bg-black text-white' : 'bg-black/5 text-gray-600 hover:bg-black/10'
                }`}
              >
                <ShieldCheck className="w-5 h-5" />
                <span className="text-sm font-semibold">{isAdminView ? 'ইউজার ভিউ' : 'এডমিন ভিউ'}</span>
              </button>
            )}

            <button 
              onClick={() => setShowHistory(!showHistory)}
              className="p-2 hover:bg-black/5 rounded-full transition-colors relative"
            >
              <History className="w-6 h-6 text-gray-600" />
              {orders.length > 0 && (
                <span className="absolute top-0 right-0 bg-emerald-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                  {orders.length}
                </span>
              )}
            </button>
            
            <div className="flex items-center gap-3 bg-white border border-black/5 px-4 py-2 rounded-2xl shadow-sm">
              <Wallet className="w-5 h-5 text-emerald-500" />
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">ব্যালেন্স</span>
                <span className="text-lg font-bold leading-none">৳{balance.toLocaleString()}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pl-2 border-l border-black/5">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center border border-black/5 overflow-hidden">
                 <User className="w-6 h-6 text-gray-400" />
              </div>
              <div className="hidden sm:flex flex-col">
                <span className="text-xs font-bold leading-none">{user.username}</span>
                <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">{user.role === 'admin' ? 'এডমিন' : 'ইউজার'}</span>
              </div>
              <button 
                onClick={handleLogout}
                className="p-2 hover:bg-rose-50 text-gray-400 hover:text-rose-500 rounded-full transition-colors"
                title="লগআউট"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <AnimatePresence mode="wait">
          {isAdminView && user.role === 'admin' ? (
            <motion.div
              key="admin"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight mb-2">এডমিন ড্যাশবোর্ড</h2>
                  <div className="flex gap-4 mt-4">
                    <button 
                      onClick={() => setAdminTab('orders')}
                      className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${adminTab === 'orders' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'bg-white border border-black/5 text-gray-500 hover:bg-gray-50'}`}
                    >
                      অর্ডার লিস্ট
                    </button>
                    <button 
                      onClick={() => setAdminTab('users')}
                      className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${adminTab === 'users' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'bg-white border border-black/5 text-gray-500 hover:bg-gray-50'}`}
                    >
                      ইউজার ম্যানেজমেন্ট
                    </button>
                  </div>
                </div>
                <div className="bg-white px-6 py-4 rounded-3xl border border-black/5 shadow-sm text-center">
                  <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold block mb-1">মোট {adminTab === 'orders' ? 'অর্ডার' : 'ইউজার'}</span>
                  <span className="text-2xl font-bold">{adminTab === 'orders' ? adminOrders.length : adminUsers.length}</span>
                </div>
              </div>

              {adminTab === 'orders' ? (
                <div className="bg-white rounded-3xl border border-black/5 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50 border-b border-black/5">
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">অর্ডার আইডি</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">ইউজার</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">সার্ভিস</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">চার্জ</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">সময়</th>
                          <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">স্ট্যাটাস</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/5">
                        {adminOrders.map((order) => (
                          <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4 font-mono text-xs text-gray-500">#{order.id}</td>
                            <td className="px-6 py-4 font-semibold">{order.username}</td>
                            <td className="px-6 py-4">{order.service_name}</td>
                            <td className="px-6 py-4 font-bold text-emerald-600">৳{order.amount.toLocaleString()}</td>
                            <td className="px-6 py-4 text-sm text-gray-500">
                              {new Date(order.timestamp).toLocaleString('bn-BD')}
                            </td>
                            <td className="px-6 py-4">
                              <span className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-bold">
                                সফল
                              </span>
                            </td>
                          </tr>
                        ))}
                        {adminOrders.length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                              কোনো অর্ডার পাওয়া যায়নি।
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 bg-white rounded-3xl border border-black/5 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-gray-50 border-b border-black/5">
                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">ইউজারনেম</th>
                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">ব্যালেন্স</th>
                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">অ্যাকশন</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/5">
                          {adminUsers.map((u) => (
                            <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                              <td className="px-6 py-4 font-semibold">{u.username}</td>
                              <td className="px-6 py-4 font-bold text-emerald-600">৳{u.balance.toLocaleString()}</td>
                              <td className="px-6 py-4">
                                <button 
                                  onClick={() => setAddBalanceForm({ username: u.username, amount: 0 })}
                                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 underline"
                                >
                                  ব্যালেন্স যোগ করুন
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  
                  <div className="bg-white p-8 rounded-[32px] border border-black/5 shadow-sm h-fit">
                    <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                      <Wallet className="w-6 h-6 text-emerald-500" />
                      ব্যালেন্স রিচার্জ
                    </h3>
                    <form onSubmit={handleAdminAddBalance} className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-gray-400">ইউজারনেম</label>
                        <input 
                          type="text" 
                          required
                          className="w-full bg-gray-50 border border-black/5 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          placeholder="ইউজারনেম লিখুন"
                          value={addBalanceForm.username}
                          onChange={e => setAddBalanceForm({...addBalanceForm, username: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-gray-400">টাকার পরিমাণ</label>
                        <input 
                          type="number" 
                          required
                          className="w-full bg-gray-50 border border-black/5 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          placeholder="টাকার পরিমাণ লিখুন"
                          value={addBalanceForm.amount || ''}
                          onChange={e => setAddBalanceForm({...addBalanceForm, amount: parseInt(e.target.value) || 0})}
                        />
                      </div>
                      <button 
                        type="submit"
                        className="w-full bg-black text-white py-4 rounded-2xl font-bold hover:bg-gray-800 transition-all active:scale-[0.98]"
                      >
                        রিচার্জ করুন
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="user"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col gap-8"
            >
              {/* Welcome Section */}
              <section>
                <h2 className="text-3xl font-bold tracking-tight mb-2">আমাদের সার্ভিসসমূহ</h2>
                <p className="text-gray-500">আপনার প্রয়োজন অনুযায়ী সেরা সার্ভিসটি বেছে নিন।</p>
              </section>

              {/* Service Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {services.map((service) => (
                  <motion.div
                    key={service.id}
                    whileHover={{ y: -4 }}
                    className="bg-white p-6 rounded-3xl border border-black/5 shadow-sm hover:shadow-md transition-all group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="p-3 bg-gray-50 rounded-2xl text-gray-600 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
                        {getServiceIcon(service.category)}
                      </div>
                      <span className="text-xs font-semibold uppercase tracking-widest text-gray-400 bg-gray-50 px-2 py-1 rounded-lg">
                        {service.category}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold mb-2">{service.name}</h3>
                    <p className="text-gray-500 text-sm mb-6 line-clamp-2">
                      {service.description}
                    </p>
                    <div className="flex items-center justify-between pt-4 border-t border-black/5">
                      <div className="flex flex-col">
                        <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">সার্ভিস চার্জ</span>
                        <span className="text-xl font-bold text-emerald-600">৳{service.charge.toLocaleString()}</span>
                      </div>
                      <button
                        onClick={() => handleOrder(service)}
                        className="bg-black text-white px-6 py-3 rounded-2xl font-semibold hover:bg-gray-800 transition-all active:scale-95 flex items-center gap-2"
                      >
                        অর্ডার নাও
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* History Sidebar */}
      <AnimatePresence>
        {showHistory && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHistory(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[60]"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-white z-[70] shadow-2xl p-8 overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                  <History className="w-6 h-6" />
                  অর্ডার হিস্ট্রি
                </h2>
                <button 
                  onClick={() => setShowHistory(false)}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>

              {orders.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-[60vh] text-gray-400">
                  <ShoppingBag className="w-16 h-16 mb-4 opacity-20" />
                  <p>এখনো কোনো অর্ডার করা হয়নি</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <div key={order.id} className="p-4 bg-gray-50 rounded-2xl border border-black/5">
                      <div className="flex justify-between items-start mb-1">
                        <h4 className="font-bold">{order.service_name}</h4>
                        <span className="font-bold text-emerald-600">- ৳{order.amount.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs text-gray-400">
                        <span>ID: {order.id}</span>
                        <span>{new Date(order.timestamp).toLocaleString('bn-BD')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Notification Toast */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100]"
          >
            <div className={`flex items-center gap-3 px-6 py-4 rounded-2xl shadow-xl border ${
              notification.type === 'success' 
                ? 'bg-emerald-500 text-white border-emerald-400' 
                : 'bg-rose-500 text-white border-rose-400'
            }`}>
              {notification.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <AlertCircle className="w-5 h-5" />
              )}
              <span className="font-medium">{notification.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-black/5 mt-12 text-center text-gray-400 text-sm">
        <p>© ২০২৪ ServiceHub. সকল স্বত্ব সংরক্ষিত।</p>
      </footer>
    </div>
  );
}
