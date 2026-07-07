import React from "react";
import { supabase } from "@/api/supabaseClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, Trash2, Plus, Minus, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function ShoppingCartModal({ isOpen, onClose, user }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: cartItems } = useQuery({
    queryKey: ['cart-items', user?.email],
    queryFn: async () => {
      const { data, error } = await supabase.from('cart_items').select('*').eq('user_email', user.email);
      if (error) throw error;
      return data;
    },
    initialData: [],
    enabled: !!user,
  });

  const updateQuantityMutation = useMutation({
    mutationFn: async ({ id, quantity }) => {
      const { data, error } = await supabase.from('cart_items').update({ quantity }).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart-items'] });
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('cart_items').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart-items'] });
      toast.success('Item removed from cart');
    },
  });

  const handleCheckout = () => {
    onClose();
    navigate(createPageUrl("Checkout") + "?type=shop");
  };

  const subtotal = cartItems.reduce((sum, item) => sum + (item.product_price * item.quantity), 0);
  const tax = subtotal * 0.08;
  const total = subtotal + tax;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-white text-2xl flex items-center gap-2">
            <ShoppingCart className="w-6 h-6" />
            Shopping Cart ({cartItems.length})
          </DialogTitle>
        </DialogHeader>

        {cartItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-12">
            <ShoppingCart className="w-20 h-20 text-[#727CFF] mb-4" />
            <p className="text-white/80 text-lg mb-2">Your cart is empty</p>
            <p className="text-[#727CFF] text-sm mb-6">Add some products to get started</p>
            <Button onClick={onClose} className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
              Continue Shopping
            </Button>
          </div>
        ) : (
          <>
            {/* Cart Items - Scrollable */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-2">
              <AnimatePresence>
                {cartItems.map((item) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="bg-white/[0.04] rounded-lg p-4 border border-white/[0.08]"
                  >
                    <div className="flex gap-4">
                      {/* Product Image */}
                      <div className="w-20 h-20 rounded-lg overflow-hidden bg-white/[0.05] flex-shrink-0">
                        {item.product_image ? (
                          <img src={item.product_image} alt={item.product_name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ShoppingCart className="w-8 h-8 text-[#727CFF]" />
                          </div>
                        )}
                      </div>

                      {/* Product Info */}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-white mb-1">{item.product_name}</h3>
                        <div className="flex flex-wrap gap-2 mb-2">
                          {item.size && (
                            <Badge className="bg-[#3210FC]/50 text-white text-xs">
                              Size: {item.size}
                            </Badge>
                          )}
                          {item.color && (
                            <Badge className="bg-[#3210FC]/50 text-white text-xs">
                              Color: {item.color}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[#3210FC] font-bold">${item.product_price.toFixed(2)}</p>
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex flex-col items-end gap-2">
                        <div className="flex items-center gap-2 bg-white/[0.05] rounded-lg p-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (item.quantity > 1) {
                                updateQuantityMutation.mutate({ id: item.id, quantity: item.quantity - 1 });
                              }
                            }}
                            className="h-6 w-6 p-0 text-white hover:bg-[#3210FC]/30"
                          >
                            <Minus className="w-3 h-3" />
                          </Button>
                          <span className="text-white font-bold w-8 text-center">{item.quantity}</span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => updateQuantityMutation.mutate({ id: item.id, quantity: item.quantity + 1 })}
                            className="h-6 w-6 p-0 text-white hover:bg-[#3210FC]/30"
                          >
                            <Plus className="w-3 h-3" />
                          </Button>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => removeItemMutation.mutate(item.id)}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Cart Summary */}
            <div className="border-t border-white/[0.08] pt-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-[#727CFF]">Subtotal</span>
                <span className="text-white font-medium">${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#727CFF]">Tax (8%)</span>
                <span className="text-white font-medium">${tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t border-white/[0.08] pt-3">
                <span className="text-white">Total</span>
                <span className="text-[#3210FC]">${total.toFixed(2)}</span>
              </div>

              <Button
                onClick={handleCheckout}
                className="w-full bg-gradient-to-r from-[#3210FC] to-[#727CFF] hover:from-[#2808d4] hover:to-[#5a6ce6] text-white py-6 text-lg font-semibold"
              >
                Proceed to Checkout
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}