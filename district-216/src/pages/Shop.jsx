import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { 
  ShoppingBag, Plus, Edit, Trash2, Search, Sparkles, 
  ShirtIcon, Palette, Book, Heart, Package
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import ImageUpload from "../components/shared/ImageUpload";

export default function Shop() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [quantity, setQuantity] = useState(1);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    image_url: "",
    category: "apparel",
    stock: 10,
    sizes: [],
    colors: [],
    featured: false,
    is_active: true
  });

  const queryClient = useQueryClient();

  const { user } = useAuth();

  const { data: products, isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const { data } = await supabase.from('products').select('*').order('created_date', { ascending: false });
      return data || [];
    },
    initialData: [],
  });

  const { data: cartItems } = useQuery({
    queryKey: ['cart-items', user?.email],
    queryFn: async () => {
      const { data } = await supabase.from('cart_items').select('*').eq('user_email', user.email);
      return data || [];
    },
    initialData: [],
    enabled: !!user,
  });

  const isAdmin = user?.role === 'admin';

  const createProductMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('products').insert(data).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setShowProductForm(false);
      resetForm();
      toast.success('Product added successfully!');
    },
  });

  const updateProductMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('products').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setShowProductForm(false);
      setEditingProduct(null);
      resetForm();
      toast.success('Product updated successfully!');
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Product deleted successfully!');
    },
  });

  const addToCartMutation = useMutation({
    mutationFn: async (item) => {
      if (!user) {
        toast.error('Please login to add items to cart');
        return;
      }

      // Check if item already exists in cart
      const existingItem = cartItems.find(
        ci => ci.product_id === item.product_id && 
             ci.size === item.size && 
             ci.color === item.color
      );

      if (existingItem) {
        // Update quantity
        const { data: result } = await supabase.from('cart_items').update({
          quantity: existingItem.quantity + item.quantity
        }).eq('id', existingItem.id).select().single();
        return result;
      } else {
        // Create new cart item
        const { data: result } = await supabase.from('cart_items').insert(item).select().single();
        return result;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart-items'] });
      setSelectedProduct(null);
      setSelectedSize("");
      setSelectedColor("");
      setQuantity(1);
      toast.success('Added to cart!');
    },
  });

  const categories = [
    { value: "all", label: "All", icon: ShoppingBag },
    { value: "apparel", label: "Apparel", icon: ShirtIcon },
    { value: "accessories", label: "Accessories", icon: Palette },
    { value: "art", label: "Art", icon: Palette },
    { value: "books", label: "Books", icon: Book },
    { value: "wellness", label: "Wellness", icon: Heart },
  ];

  const filteredProducts = products.filter(product => {
    if (!product.is_active) return false;
    const matchesCategory = activeCategory === "all" || product.category === activeCategory;
    const matchesSearch = !searchQuery || 
      product.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const featuredProducts = filteredProducts.filter(p => p.featured);
  const regularProducts = filteredProducts.filter(p => !p.featured);

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      price: "",
      image_url: "",
      category: "apparel",
      stock: 10,
      sizes: [],
      colors: [],
      featured: false,
      is_active: true
    });
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData(product);
    setShowProductForm(true);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.price) {
      toast.error('Please fill in required fields');
      return;
    }

    const data = {
      ...formData,
      price: parseFloat(formData.price),
      stock: parseInt(formData.stock) || 0
    };

    if (editingProduct) {
      updateProductMutation.mutate({ id: editingProduct.id, data });
    } else {
      createProductMutation.mutate(data);
    }
  };

  const handleAddToCart = () => {
    const product = selectedProduct;
    
    if (product.sizes?.length > 0 && !selectedSize) {
      toast.error('Please select a size');
      return;
    }
    
    if (product.colors?.length > 0 && !selectedColor) {
      toast.error('Please select a color');
      return;
    }

    addToCartMutation.mutate({
      user_email: user.email,
      product_id: product.id,
      product_name: product.name,
      product_price: product.price,
      product_image: product.image_url,
      quantity: quantity,
      size: selectedSize,
      color: selectedColor
    });
  };

  return (
    <div className="d216-page-bottom">
      {/* Header */}
      <div className="px-4 lg:px-8 pt-8 pb-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7 text-[#3210FC]" />
              </div>
              <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">Shop</p>
              <h1 className="d216-heading text-3xl font-bold text-white mb-2">
                Official Merch
              </h1>
              <p className="text-white/40 text-[15px]">District 216 Official Merchandise</p>
            </div>
            {isAdmin && (
              <button
                onClick={() => {
                  resetForm();
                  setEditingProduct(null);
                  setShowProductForm(true);
                }}
                className="d216-btn-primary rounded-xl px-5 py-3 text-sm font-semibold flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Product
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 lg:px-8 py-6 max-w-7xl mx-auto">
        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-white/25" />
            <Input
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-11 h-12 bg-white/[0.04] border-white/[0.06] text-white placeholder:text-white/25 rounded-xl"
            />
          </div>
        </div>

        {/* Category Tabs */}
        <Tabs value={activeCategory} onValueChange={setActiveCategory} className="mb-8">
          <TabsList className="bg-white/[0.04] border border-white/[0.06] w-full flex-wrap h-auto p-1 rounded-xl">
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <TabsTrigger 
                  key={cat.value}
                  value={cat.value} 
                  className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40 flex-1 min-w-[80px] rounded-lg"
                >
                  <Icon className="w-4 h-4 mr-1" />
                  {cat.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        {/* Featured Products */}
        {featuredProducts.length > 0 && (
          <div className="mb-8">
            <h2 className="d216-heading text-2xl font-bold text-white mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#3210FC]" />
              Featured
            </h2>
            <div className="grid md:grid-cols-2 gap-6">
              {featuredProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isAdmin={isAdmin}
                  onEdit={handleEdit}
                  onDelete={() => deleteProductMutation.mutate(product.id)}
                  onClick={() => setSelectedProduct(product)}
                  index={index}
                  featured
                />
              ))}
            </div>
          </div>
        )}

        {/* Regular Products */}
        {regularProducts.length > 0 && (
          <div>
            {featuredProducts.length > 0 && (
              <h2 className="d216-heading text-2xl font-bold text-white mb-4">All Products</h2>
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {regularProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isAdmin={isAdmin}
                  onEdit={handleEdit}
                  onDelete={() => deleteProductMutation.mutate(product.id)}
                  onClick={() => setSelectedProduct(product)}
                  index={index}
                />
              ))}
            </div>
          </div>
        )}

        {filteredProducts.length === 0 && !isLoading && (
          <div className="text-center py-24">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
              <Package className="w-8 h-8 text-[#727CFF]" />
            </div>
            <p className="text-white/60 text-lg font-medium mb-1">No products found</p>
            <p className="text-white/30 text-sm">
              {searchQuery ? 'Try adjusting your search' : 'Check back soon for new items'}
            </p>
          </div>
        )}
      </div>

      {/* Product Form Dialog */}
      {showProductForm && (
        <Dialog open={showProductForm} onOpenChange={setShowProductForm}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-white text-2xl">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Product Name *</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  placeholder="Enter product name"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Description</label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white h-24"
                  placeholder="Describe the product..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#727CFF] mb-2">Price *</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) => setFormData({...formData, price: e.target.value})}
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                    placeholder="29.99"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#727CFF] mb-2">Stock</label>
                  <Input
                    type="number"
                    value={formData.stock}
                    onChange={(e) => setFormData({...formData, stock: e.target.value})}
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                    placeholder="10"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Category *</label>
                <Select 
                  value={formData.category} 
                  onValueChange={(value) => setFormData({...formData, category: value})}
                >
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="apparel">Apparel</SelectItem>
                    <SelectItem value="accessories">Accessories</SelectItem>
                    <SelectItem value="art">Art</SelectItem>
                    <SelectItem value="books">Books</SelectItem>
                    <SelectItem value="wellness">Wellness</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <ImageUpload
                value={formData.image_url}
                onChange={(url) => setFormData({...formData, image_url: url})}
                label="Product Image"
              />

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Sizes (comma separated)</label>
                <Input
                  value={formData.sizes?.join(', ') || ''}
                  onChange={(e) => setFormData({...formData, sizes: e.target.value.split(',').map(s => s.trim()).filter(Boolean)})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  placeholder="S, M, L, XL"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Colors (comma separated)</label>
                <Input
                  value={formData.colors?.join(', ') || ''}
                  onChange={(e) => setFormData({...formData, colors: e.target.value.split(',').map(c => c.trim()).filter(Boolean)})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  placeholder="Black, White, Blue"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="featured"
                  checked={formData.featured}
                  onChange={(e) => setFormData({...formData, featured: e.target.checked})}
                  className="w-4 h-4"
                />
                <label htmlFor="featured" className="text-white text-sm">
                  Mark as Featured
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowProductForm(false);
                    setEditingProduct(null);
                    resetForm();
                  }}
                  className="flex-1 border-white/[0.08] text-[#727CFF]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                  disabled={createProductMutation.isPending || updateProductMutation.isPending}
                >
                  {editingProduct ? 'Update Product' : 'Add Product'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Product Details Dialog */}
      {selectedProduct && (
        <Dialog open={!!selectedProduct} onOpenChange={() => setSelectedProduct(null)}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-3xl">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Product Image */}
              <div className="relative aspect-square rounded-lg overflow-hidden bg-white/[0.04]">
                {selectedProduct.image_url ? (
                  <img 
                    src={selectedProduct.image_url} 
                    alt={selectedProduct.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="w-20 h-20 text-[#727CFF]" />
                  </div>
                )}
                {selectedProduct.featured && (
                  <Badge className="absolute top-4 right-4 bg-gradient-to-r from-yellow-500 to-orange-500 text-white border-0">
                    <Sparkles className="w-3 h-3 mr-1" />
                    Featured
                  </Badge>
                )}
              </div>

              {/* Product Info */}
              <div className="space-y-4">
                <div>
                  <h2 className="text-2xl font-bold text-white mb-2">{selectedProduct.name}</h2>
                  <p className="text-3xl font-bold text-[#3210FC]">${selectedProduct.price.toFixed(2)}</p>
                </div>

                {selectedProduct.description && (
                  <p className="text-white/80">{selectedProduct.description}</p>
                )}

                <div className="flex items-center gap-2">
                  <Badge className="bg-[#3210FC]/50 text-white capitalize">
                    {selectedProduct.category}
                  </Badge>
                  {selectedProduct.stock > 0 ? (
                    <Badge className="bg-green-600 text-white">
                      {selectedProduct.stock} in stock
                    </Badge>
                  ) : (
                    <Badge className="bg-red-600 text-white">
                      Out of stock
                    </Badge>
                  )}
                </div>

                {/* Size Selection */}
                {selectedProduct.sizes?.length > 0 && (
                  <div>
                    <label className="block text-sm text-[#727CFF] mb-2">Size</label>
                    <div className="flex flex-wrap gap-2">
                      {selectedProduct.sizes.map(size => (
                        <Button
                          key={size}
                          variant={selectedSize === size ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedSize(size)}
                          className={selectedSize === size ? "bg-[#3210FC]" : "border-white/[0.08] text-[#727CFF]"}
                        >
                          {size}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Color Selection */}
                {selectedProduct.colors?.length > 0 && (
                  <div>
                    <label className="block text-sm text-[#727CFF] mb-2">Color</label>
                    <div className="flex flex-wrap gap-2">
                      {selectedProduct.colors.map(color => (
                        <Button
                          key={color}
                          variant={selectedColor === color ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedColor(color)}
                          className={selectedColor === color ? "bg-[#3210FC]" : "border-white/[0.08] text-[#727CFF]"}
                        >
                          {color}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quantity */}
                <div>
                  <label className="block text-sm text-[#727CFF] mb-2">Quantity</label>
                  <div className="flex items-center gap-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="border-white/[0.08] text-[#727CFF]"
                    >
                      -
                    </Button>
                    <span className="text-white font-bold text-lg w-12 text-center">{quantity}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setQuantity(Math.min(selectedProduct.stock, quantity + 1))}
                      className="border-white/[0.08] text-[#727CFF]"
                    >
                      +
                    </Button>
                  </div>
                </div>

                {/* Add to Cart */}
                <Button
                  onClick={handleAddToCart}
                  disabled={selectedProduct.stock === 0 || addToCartMutation.isPending || !user}
                  className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white py-6"
                >
                  <ShoppingBag className="w-5 h-5 mr-2" />
                  {!user ? 'Login to Purchase' : selectedProduct.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function ProductCard({ product, isAdmin, onEdit, onDelete, onClick, index, featured }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
    >
      <Card className={`overflow-hidden border-white/[0.08] d216-glass hover:border-[#3210FC] transition-all group ${featured ? 'ring-2 ring-[#3210FC]' : ''}`}>
        {/* Product Image */}
        <div className="relative aspect-square overflow-hidden bg-white/[0.04] cursor-pointer" onClick={onClick}>
          {product.image_url ? (
            <img src={product.image_url} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package className="w-16 h-16 text-[#727CFF]" />
            </div>
          )}
          {featured && (
            <Badge className="absolute top-2 right-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white border-0">
              <Sparkles className="w-3 h-3 mr-1" />
              Featured
            </Badge>
          )}
          {product.stock === 0 && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <Badge className="bg-red-600 text-white">Out of Stock</Badge>
            </div>
          )}
        </div>

        <div className="p-4">
          {/* Product Info */}
          <div className="mb-3">
            <h3 className="text-lg font-bold text-white truncate cursor-pointer hover:text-[#3210FC]" onClick={onClick}>
              {product.name}
            </h3>
            <div className="flex items-center justify-between mt-2">
              <p className="text-2xl font-bold text-[#3210FC]">${product.price.toFixed(2)}</p>
              <Badge className="bg-[#3210FC]/50 text-white text-xs capitalize">
                {product.category}
              </Badge>
            </div>
          </div>

          {/* Description */}
          {product.description && (
            <p className="text-white/80 text-sm mb-3 line-clamp-2">
              {product.description}
            </p>
          )}

          {/* Stock */}
          <div className="mb-3">
            <Badge variant="outline" className={`border-white/[0.08] text-xs ${product.stock > 0 ? 'text-green-400' : 'text-red-400'}`}>
              {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
            </Badge>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              onClick={onClick}
              className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              disabled={product.stock === 0}
            >
              <ShoppingBag className="w-4 h-4 mr-2" />
              {product.stock === 0 ? 'Sold Out' : 'View'}
            </Button>
            {isAdmin && (
              <>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => onEdit(product)}
                  className="border-white/[0.08] text-[#727CFF]"
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => {
                    if (confirm('Delete this product?')) {
                      onDelete();
                    }
                  }}
                  className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}