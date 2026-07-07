
import React, { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Lock, ArrowLeft, Loader2, Check, CreditCard, Mail, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

// Authorize.net Accept.js client ID (set via env or hardcode for now)
const AUTHNET_CLIENT_KEY = import.meta.env.VITE_AUTHNET_CLIENT_KEY || '';
const AUTHNET_API_LOGIN_ID = import.meta.env.VITE_AUTHNET_API_LOGIN_ID || '';
const AUTHNET_SANDBOX = import.meta.env.VITE_AUTHNET_SANDBOX !== 'false';

export default function Checkout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const checkoutType = urlParams.get('type') || 'membership';
  const tier = urlParams.get('tier') || 'online';
  const cycle = urlParams.get('cycle') || 'monthly';

  const [step, setStep] = useState(1);
  const [processing, setProcessing] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [paymentError, setPaymentError] = useState(null);
  const [acceptJsLoaded, setAcceptJsLoaded] = useState(false);
  const acceptJsLoadedRef = useRef(false);

  const [cardData, setCardData] = useState({
    cardNumber: '',
    expMonth: '',
    expYear: '',
    cardCode: '',
  });

  // Load Accept.js script
  useEffect(() => {
    if (acceptJsLoadedRef.current) return;
    const scriptUrl = AUTHNET_SANDBOX
      ? 'https://jstest.authorize.net/v1/Accept.js'
      : 'https://js.authorize.net/v1/Accept.js';
    
    const existing = document.querySelector(`script[src="${scriptUrl}"]`);
    if (existing) {
      setAcceptJsLoaded(true);
      acceptJsLoadedRef.current = true;
      return;
    }

    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.onload = () => {
      setAcceptJsLoaded(true);
      acceptJsLoadedRef.current = true;
    };
    document.head.appendChild(script);
  }, []);

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    street_address: '',
    city: '',
    state: '',
    zip_code: '',
    country: 'USA',
  });

  const { user } = useAuth();

  // Fetch the actual subscription plan from database
  const { data: selectedPlan, isLoading: planLoading } = useQuery({
    queryKey: ['selected-plan', tier],
    queryFn: async () => {
      const { data: plans } = await supabase.from('subscription_plans').select('*').eq('tier_id', tier).eq('is_active', true);
      return plans[0] || null;
    },
    enabled: checkoutType === 'membership',
  });

  const { data: cartItems } = useQuery({
    queryKey: ['cart-items', user?.email],
    queryFn: async () => {
      const { data } = await supabase.from('cart_items').select('*').eq('user_email', user.email);
      return data || [];
    },
    initialData: [],
    enabled: !!user && checkoutType === 'shop',
  });

  // Calculate totals based on checkout type
  let amount, tax, total, orderDescription;
  
  if (checkoutType === 'shop') {
    const subtotal = cartItems.reduce((sum, item) => sum + (item.product_price * item.quantity), 0);
    amount = subtotal;
    tax = amount * 0.08;
    total = amount + tax;
    orderDescription = `${cartItems.length} item${cartItems.length !== 1 ? 's' : ''}`;
  } else if (selectedPlan) {
    amount = cycle === 'monthly' ? selectedPlan.monthly_price : selectedPlan.yearly_price;
    tax = amount * 0.08;
    total = amount + tax;
    orderDescription = `${selectedPlan.name} - ${cycle}`;
  }

  // Tokenize card via Accept.js then process payment server-side
  const tokenizeAndPay = useCallback(() => {
    return new Promise((resolve, reject) => {
      if (!window.Accept) {
        reject(new Error('Accept.js not loaded'));
        return;
      }

      const authData = {
        clientKey: AUTHNET_CLIENT_KEY,
        apiLoginID: AUTHNET_API_LOGIN_ID,
      };

      const cardDataForAccept = {
        cardNumber: cardData.cardNumber.replace(/\s/g, ''),
        month: cardData.expMonth.padStart(2, '0'),
        year: cardData.expYear,
        cardCode: cardData.cardCode,
      };

      const secureData = { authData, cardData: cardDataForAccept };

      window.Accept.dispatchData(secureData, (response) => {
        if (response.messages.resultCode === 'Error') {
          const errorMsg = response.messages.message.map(m => m.text).join(', ');
          reject(new Error(errorMsg));
        } else {
          resolve(response.opaqueData);
        }
      });
    });
  }, [cardData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (step === 1) {
      if (!formData.full_name || !formData.email) {
        toast.error('Please fill in all required fields');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!formData.street_address || !formData.city || !formData.state || !formData.zip_code) {
        toast.error('Please fill in all address fields');
        return;
      }

      // Save address, proceed to payment step
      try {
        await supabase.from('addresses').insert({
          user_email: formData.email,
          type: 'billing',
          street_address: formData.street_address,
          city: formData.city,
          state: formData.state,
          zip_code: formData.zip_code,
          country: formData.country,
          is_default: false
        });
      } catch (err) {
        console.error('Failed to save address:', err);
      }
      setStep(3);
    } else if (step === 3) {
      // Validate card fields
      const cleanNumber = cardData.cardNumber.replace(/\s/g, '');
      if (!cleanNumber || cleanNumber.length < 13 || !cardData.expMonth || !cardData.expYear || !cardData.cardCode) {
        toast.error('Please fill in all card fields');
        return;
      }

      setProcessing(true);
      setPaymentError(null);
      try {
        // Step 1: Tokenize via Accept.js (client-side — card data never hits our server)
        const opaqueData = await tokenizeAndPay();

        // Step 2: Send token to our edge function
        const nameParts = formData.full_name.split(' ');
        const paymentData = {
          type: checkoutType,
          opaqueData,
          billingAddress: {
            firstName: nameParts[0] || '',
            lastName: nameParts.slice(1).join(' ') || '',
            address: formData.street_address,
            city: formData.city,
            state: formData.state,
            zip: formData.zip_code,
            country: formData.country,
          },
          ...(checkoutType === 'shop'
            ? {
                items: cartItems.map(item => ({
                  id: item.id,
                  name: `${item.product_name}${item.size ? ` (${item.size})` : ''}${item.color ? ` - ${item.color}` : ''}`,
                  price: item.product_price,
                  quantity: item.quantity,
                })),
              }
            : { tier, cycle }),
        };

        const { data: result, error } = await supabase.functions.invoke('processPayment', { body: paymentData });
        if (error) throw error;

        if (result.success) {
          setOrderId(result.order_number);
          setOrderComplete(true);
          queryClient.invalidateQueries();
        } else {
          throw new Error(result.error || 'Payment failed');
        }
      } catch (err) {
        console.error('Payment error:', err);
        const friendlyMessage = err.message?.includes('Accept.js')
          ? 'Payment system failed to load. Please refresh and try again.'
          : err.message?.includes('network') || err.message?.includes('fetch')
          ? 'Network error — please check your connection and try again.'
          : err.message || 'Payment could not be processed. Please try again.';
        setPaymentError(friendlyMessage);
        toast.error('Payment failed');
      } finally {
        setProcessing(false);
      }
    }
  };

  if (planLoading && checkoutType === 'membership') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-[#727CFF]">Loading...</div>
      </div>
    );
  }

  if (checkoutType === 'membership' && !selectedPlan) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="d216-glass rounded-2xl p-8 text-center">
          <h1 className="text-2xl font-bold text-white mb-2">Plan Not Found</h1>
          <p className="text-[#727CFF] mb-6">The selected membership plan is not available.</p>
          <Button onClick={() => navigate(createPageUrl("Memberships"))} className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
            View Memberships
          </Button>
        </Card>
      </div>
    );
  }

  if (orderComplete) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-lg w-full"
        >
          <Card className="d216-glass rounded-2xl p-8 text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring" }}
            >
              <CheckCircle className="w-20 h-20 text-green-500 mx-auto mb-6" />
            </motion.div>
            
            <h1 className="text-3xl font-bold text-white mb-2">
              {checkoutType === 'shop' ? 'Order Confirmed!' : 'Welcome to District 216!'}
            </h1>
            <p className="text-[#727CFF] mb-6">
              {checkoutType === 'shop' 
                ? 'Your order has been placed successfully' 
                : 'Your membership is now active and ready to explore'}
            </p>
            
            <div className="bg-white/[0.05] rounded-lg p-6 mb-6 text-left">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#727CFF]">Order Number:</span>
                  <span className="text-white font-mono font-bold">{orderId}</span>
                </div>
                {checkoutType === 'shop' ? (
                  <div className="flex justify-between">
                    <span className="text-[#727CFF]">Items:</span>
                    <span className="text-white">{orderDescription}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="text-[#727CFF]">Membership:</span>
                      <span className="text-white font-bold">{selectedPlan?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#727CFF]">Billing:</span>
                      <span className="text-white capitalize">{cycle}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between pt-2 border-t border-white/[0.08]">
                  <span className="text-[#727CFF]">Total Paid:</span>
                  <span className="text-white font-bold text-lg">${total?.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {checkoutType === 'membership' && (
              <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4 mb-6 space-y-2">
                {[
                  `Welcome email sent to ${formData.email}`,
                  'In-app notifications created',
                  'Membership tier activated',
                  'Full access unlocked'
                ].map((text, i) => (
                  <div key={i} className="flex items-center gap-2 text-green-400 text-sm font-medium">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            )}

            {checkoutType === 'shop' && (
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 mb-6 space-y-2">
                {[
                  'Order confirmation sent',
                  'Processing your items',
                  'Track order in your profile'
                ].map((text, i) => (
                  <div key={i} className="flex items-center gap-2 text-blue-400 text-sm font-medium">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3">
              <Button 
                onClick={() => navigate(checkoutType === 'shop' ? createPageUrl("Shop") : createPageUrl("Events"))}
                className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white font-semibold py-6 text-base"
              >
                {checkoutType === 'shop' ? 'Continue Shopping' : 'Browse Events'}
              </Button>
              <Button 
                onClick={() => navigate(createPageUrl("Profile"))}
                variant="outline"
                className="w-full border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04] py-6 text-base"
              >
                View Profile
              </Button>
            </div>

            <div className="mt-6 pt-6 border-t border-white/[0.08]">
              <p className="text-[#727CFF] text-sm flex items-center gap-2">
                <Mail className="w-4 h-4" /> Confirmation sent to <span className="text-white font-medium">{formData.email}</span>
              </p>
            </div>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12 px-4 lg:px-8 d216-page-bottom">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(checkoutType === 'shop' ? createPageUrl("Shop") : createPageUrl("Memberships"))}
            className="text-[#727CFF] hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            {checkoutType === 'shop' ? 'Back to Shop' : 'Back to Memberships'}
          </Button>
          <div className="flex items-center gap-4 mb-2">
            <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
              <CreditCard className="w-7 h-7 text-[#727CFF]" />
            </div>
            <div>
              <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">DISTRICT 216</p>
              <h1 className="d216-heading text-3xl font-bold text-white mb-2">Checkout</h1>
              <p className="text-white/40 text-[15px]">
                {checkoutType === 'shop' ? 'Complete your purchase' : 'Complete your membership purchase'}
              </p>
            </div>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center mb-8 gap-4">
          {[1, 2, 3].map((num) => (
            <React.Fragment key={num}>
              <div className="flex items-center gap-2">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                  step >= num ? 'bg-[#3210FC] text-white' : 'bg-white/[0.05] text-[#727CFF]'
                }`}>
                  {num}
                </div>
                <span className={`hidden sm:inline ${step >= num ? 'text-white' : 'text-[#727CFF]'}`}>
                  {num === 1 ? 'Info' : num === 2 ? 'Address' : 'Payment'}
                </span>
              </div>
              {num < 3 && (
                <div className={`w-12 h-1 rounded ${step > num ? 'bg-[#3210FC]' : 'bg-white/[0.05]'}`} />
              )}
            </React.Fragment>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Form */}
          <div className="lg:col-span-2">
            <Card className="d216-glass rounded-2xl p-6">
              <form onSubmit={handleSubmit} className="space-y-6">
                <AnimatePresence mode="wait">
                  {/* Step 1: Personal Info */}
                  {step === 1 && (
                    <motion.div
                      key="step1"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-4"
                    >
                      <h2 className="text-xl font-bold text-white mb-4">Personal Information</h2>
                      
                      <div>
                        <label className="block text-sm text-[#727CFF] mb-2">Full Name *</label>
                        <Input
                          value={formData.full_name}
                          onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                          className="bg-white/[0.05] border-white/[0.08] text-white"
                          placeholder="John Doe"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-sm text-[#727CFF] mb-2">Email *</label>
                        <Input
                          type="email"
                          value={formData.email}
                          onChange={(e) => setFormData({...formData, email: e.target.value})}
                          className="bg-white/[0.05] border-white/[0.08] text-white"
                          placeholder="john@example.com"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-sm text-[#727CFF] mb-2">Phone</label>
                        <Input
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => setFormData({...formData, phone: e.target.value})}
                          className="bg-white/[0.05] border-white/[0.08] text-white"
                          placeholder="(555) 123-4567"
                        />
                      </div>
                    </motion.div>
                  )}

                  {/* Step 2: Billing Address */}
                  {step === 2 && (
                    <motion.div
                      key="step2"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-4"
                    >
                      <h2 className="text-xl font-bold text-white mb-4">Billing Address</h2>
                      
                      <div>
                        <label className="block text-sm text-[#727CFF] mb-2">Street Address *</label>
                        <Input
                          value={formData.street_address}
                          onChange={(e) => setFormData({...formData, street_address: e.target.value})}
                          className="bg-white/[0.05] border-white/[0.08] text-white"
                          placeholder="123 Main St"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm text-[#727CFF] mb-2">City *</label>
                          <Input
                            value={formData.city}
                            onChange={(e) => setFormData({...formData, city: e.target.value})}
                            className="bg-white/[0.05] border-white/[0.08] text-white"
                            placeholder="Chicago"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-sm text-[#727CFF] mb-2">State *</label>
                          <Input
                            value={formData.state}
                            onChange={(e) => setFormData({...formData, state: e.target.value})}
                            className="bg-white/[0.05] border-white/[0.08] text-white"
                            placeholder="IL"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm text-[#727CFF] mb-2">ZIP Code *</label>
                          <Input
                            value={formData.zip_code}
                            onChange={(e) => setFormData({...formData, zip_code: e.target.value})}
                            className="bg-white/[0.05] border-white/[0.08] text-white"
                            placeholder="60601"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-sm text-[#727CFF] mb-2">Country *</label>
                          <Select 
                            value={formData.country} 
                            onValueChange={(val) => setFormData({...formData, country: val})}
                          >
                            <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="USA">United States</SelectItem>
                              <SelectItem value="Canada">Canada</SelectItem>
                              <SelectItem value="UK">United Kingdom</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Step 3: Payment */}
                  {step === 3 && (
                    <motion.div
                      key="step3"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-4"
                    >
                      <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                        <CreditCard className="w-5 h-5" />
                        Payment Details
                      </h2>

                      <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 mb-4">
                        <p className="text-green-400 text-sm flex items-center gap-2">
                          <Lock className="w-3 h-3" />
                          Card info is tokenized by Authorize.net and never touches our servers
                        </p>
                      </div>
                      
                      <div>
                        <label className="block text-sm text-[#727CFF] mb-2">Card Number *</label>
                        <Input
                          value={cardData.cardNumber}
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, '').substring(0, 16);
                            const formatted = v.replace(/(\d{4})/g, '$1 ').trim();
                            setCardData({...cardData, cardNumber: formatted});
                          }}
                          className="bg-white/[0.05] border-white/[0.08] text-white font-mono"
                          placeholder="4111 1111 1111 1111"
                          maxLength={19}
                          required
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm text-[#727CFF] mb-2">Month *</label>
                          <Select 
                            value={cardData.expMonth} 
                            onValueChange={(val) => setCardData({...cardData, expMonth: val})}
                          >
                            <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                              <SelectValue placeholder="MM" />
                            </SelectTrigger>
                            <SelectContent>
                              {Array.from({length: 12}, (_, i) => String(i + 1).padStart(2, '0')).map(m => (
                                <SelectItem key={m} value={m}>{m}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="block text-sm text-[#727CFF] mb-2">Year *</label>
                          <Select 
                            value={cardData.expYear} 
                            onValueChange={(val) => setCardData({...cardData, expYear: val})}
                          >
                            <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                              <SelectValue placeholder="YYYY" />
                            </SelectTrigger>
                            <SelectContent>
                              {Array.from({length: 10}, (_, i) => String(new Date().getFullYear() + i)).map(y => (
                                <SelectItem key={y} value={y}>{y}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="block text-sm text-[#727CFF] mb-2">CVV *</label>
                          <Input
                            type="password"
                            value={cardData.cardCode}
                            onChange={(e) => setCardData({...cardData, cardCode: e.target.value.replace(/\D/g, '').substring(0, 4)})}
                            className="bg-white/[0.05] border-white/[0.08] text-white font-mono"
                            placeholder="•••"
                            maxLength={4}
                            required
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Payment Error Banner */}
                {paymentError && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-red-500/10 border border-red-500/30 rounded-lg p-4"
                  >
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-red-400 font-medium text-sm">Payment Failed</p>
                        <p className="text-red-400/80 text-sm mt-1">{paymentError}</p>
                        <p className="text-white/40 text-xs mt-2">Your card has not been charged. You can update your details and try again.</p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Form Actions */}
                <div className="flex gap-3 pt-4">
                  {step > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStep(step - 1)}
                      className="flex-1 border-white/[0.08] text-[#727CFF]"
                      disabled={processing}
                    >
                      Back
                    </Button>
                  )}
                  <Button
                    type="submit"
                    className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                    disabled={processing}
                  >
                    {processing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Processing payment...
                      </>
                    ) : step === 3 ? (
                      <>
                        <Lock className="w-4 h-4 mr-2" />
                        Pay ${total?.toFixed(2) || '0.00'}
                      </>
                    ) : (
                      'Continue'
                    )}
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <Card className="d216-glass rounded-2xl p-6 sticky top-24">
              <h2 className="text-xl font-bold text-white mb-4">Order Summary</h2>
              
              {checkoutType === 'shop' ? (
                <div className="space-y-4">
                  {cartItems.length > 0 ? (
                    <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                      {cartItems.map(item => (
                        <div key={item.id} className="bg-white/[0.05] rounded-lg p-3">
                          <div className="flex gap-3 items-center">
                            {item.product_image && (
                              <img src={item.product_image} alt={item.product_name} className="w-12 h-12 rounded object-cover" />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-white font-medium truncate">{item.product_name}</p>
                              {(item.size || item.color) && (
                                <p className="text-xs text-[#727CFF]">
                                  {item.size && `Size: ${item.size}`}
                                  {item.size && item.color && ' • '}
                                  {item.color && `Color: ${item.color}`}
                                </p>
                              )}
                              <p className="text-xs text-[#727CFF]">Qty: {item.quantity} × ${item.product_price.toFixed(2)}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[#727CFF] text-sm">Your cart is empty.</p>
                  )}
                </div>
              ) : selectedPlan ? (
                <div className="space-y-4">
                  <div className="bg-white/[0.05] rounded-lg p-4">
                    <h3 className="font-semibold text-white text-lg mb-2">{selectedPlan.name}</h3>
                    <p className="text-sm text-white/80 mb-3">{selectedPlan.description}</p>
                    <Badge className="bg-[#3210FC] text-white capitalize mb-3">{cycle}</Badge>
                    
                    {selectedPlan.features && selectedPlan.features.length > 0 && (
                      <div className="border-t border-white/[0.08] pt-3 mt-3">
                        <p className="text-xs text-[#727CFF] font-semibold mb-2">Includes:</p>
                        <ul className="space-y-2">
                          {selectedPlan.features.map((feature, i) => (
                            <li key={i} className="flex items-start gap-2 text-xs text-white/80">
                              <Check className="w-3 h-3 text-green-400 flex-shrink-0 mt-0.5" />
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              <div className="space-y-3 text-sm border-t border-white/[0.08] pt-4 mt-4">
                <div className="flex justify-between">
                  <span className="text-[#727CFF]">Subtotal</span>
                  <span className="text-white">${amount?.toFixed(2) || '0.00'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#727CFF]">Tax</span>
                  <span className="text-white">${tax?.toFixed(2) || '0.00'}</span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t border-white/[0.08] pt-3">
                  <span className="text-white">Total</span>
                  <span className="text-white">${total?.toFixed(2) || '0.00'}</span>
                </div>
              </div>

              {checkoutType === 'membership' && (
                <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3 mt-4">
                  <div className="flex items-center gap-2 text-green-400 text-sm">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{cycle === 'yearly' ? 'Save 2 months!' : 'Cancel anytime'}</span>
                  </div>
                </div>
              )}

              <div className="text-xs text-[#727CFF] space-y-1 mt-4">
                <p>• Instant access after payment</p>
                {checkoutType === 'membership' && (
                  <>
                    <p>• Welcome email & notifications</p>
                    <p>• Auto-renewal (cancel anytime)</p>
                  </>
                )}
                <p>• Secure encrypted payment</p>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
