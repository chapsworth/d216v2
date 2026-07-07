import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, CheckCircle, Loader2, Mail, MessageSquare, Sparkles } from "lucide-react";
import { toast } from "sonner";

export default function Assessment({ isOpen, onClose }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);

  const { user } = useAuth();

  const [formData, setFormData] = useState({
    // Personal Info
    full_name: user?.full_name || '',
    email: user?.email || '',
    phone: '',
    
    // Step 1: Goals & Intentions
    primary_goal: '',
    specific_intentions: '',
    
    // Step 2: Experience Level
    psychedelic_experience: '',
    substances_tried: [],
    last_experience_timeframe: '',
    
    // Step 3: Current State
    current_challenges: [],
    mental_health_considerations: '',
    medications: '',
    
    // Step 4: Preferences
    preferred_setting: '',
    group_or_individual: '',
    travel_willingness: '',
    
    // Step 5: Commitment
    timeline: '',
    budget_range: '',
    additional_notes: ''
  });

  const totalSteps = 6;
  const progress = (currentStep / totalSteps) * 100;

  const submitAssessment = useMutation({
    mutationFn: async (data) => {
      // Check if member already exists for this user
      const { data: existing, error: filterError } = await supabase.from('members').select('*').eq('email', data.email);
      if (filterError) throw filterError;
      let assessment;
      if (existing.length > 0) {
        const { data: updated, error: updateError } = await supabase.from('members').update({
          bio: `JourneyŌM Assessment Completed`,
          interests: data.substances_tried,
          assessment_data: JSON.stringify(data),
          assessment_completed: true
        }).eq('id', existing[0].id).select().single();
        if (updateError) throw updateError;
        assessment = updated;
      } else {
        const { data: created, error: createError } = await supabase.from('members').insert({
          email: data.email,
          full_name: data.full_name,
          bio: `JourneyŌM Assessment Completed`,
          interests: data.substances_tried,
          assessment_data: JSON.stringify(data),
          assessment_completed: true
        }).select().single();
        if (createError) throw createError;
        assessment = created;
      }

      // Send notification to admin
      const { error: notifError1 } = await supabase.from('notifications').insert({
        user_email: 'admin@district216.com',
        title: 'New JourneyŌM Assessment',
        message: `${data.full_name} (${data.email}) completed the wellness assessment. Goal: ${data.primary_goal}`,
        type: 'system'
      }).select().single();
      if (notifError1) throw notifError1;

      // Send confirmation to user
      const { error: notifError2 } = await supabase.from('notifications').insert({
        user_email: data.email,
        title: 'Assessment Received!',
        message: 'Thank you for completing the JourneyŌM assessment. Our concierge team will review your responses and reach out within 24-48 hours to schedule your consultation.',
        type: 'system'
      }).select().single();
      if (notifError2) throw notifError2;

      return assessment;
    },
    onSuccess: () => {
      setComplete(true);
      toast.success('Assessment submitted successfully!');
    },
    onError: (error) => {
      toast.error('Failed to submit assessment');
      console.error(error);
    }
  });

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    await submitAssessment.mutateAsync(formData);
    setSubmitting(false);
  };

  const updateFormData = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const toggleArrayValue = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter(v => v !== value)
        : [...prev[field], value]
    }));
  };

  if (complete) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-lg">
          <div className="text-center py-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", duration: 0.5 }}
            >
              <CheckCircle className="w-20 h-20 text-green-500 mx-auto mb-6" />
            </motion.div>
            <h2 className="text-2xl font-bold text-white mb-4">Assessment Complete!</h2>
            <p className="text-[#727CFF] mb-6">
              Thank you for sharing your journey with us. Our concierge team will review your responses and reach out within 24-48 hours to schedule your personalized consultation.
            </p>
            <div className="bg-white/[0.05] rounded-xl p-5 mb-6 space-y-3">
              <div className="flex items-center gap-3 text-white/60 text-sm">
                <Mail className="w-4 h-4 text-[#727CFF] flex-shrink-0" />
                <span>Check your email for confirmation</span>
              </div>
              <div className="flex items-center gap-3 text-white/60 text-sm">
                <MessageSquare className="w-4 h-4 text-[#727CFF] flex-shrink-0" />
                <span>We'll contact you soon to schedule</span>
              </div>
              <div className="flex items-center gap-3 text-white/60 text-sm">
                <Sparkles className="w-4 h-4 text-[#727CFF] flex-shrink-0" />
                <span>Your healing journey starts here</span>
              </div>
            </div>
            <Button
              onClick={onClose}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-white text-xl">JourneyŌM Wellness Assessment</DialogTitle>
          <p className="text-[#727CFF] text-sm">Step {currentStep} of {totalSteps}</p>
        </DialogHeader>

        {/* Progress Bar */}
        <Progress value={progress} className="h-2 mb-6" />

        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* Step 0: Personal Info */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Contact Information</h3>
                <div>
                  <Label className="text-[#727CFF]">Full Name *</Label>
                  <Input
                    value={formData.full_name}
                    onChange={(e) => updateFormData('full_name', e.target.value)}
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                    placeholder="Your full name"
                  />
                </div>
                <div>
                  <Label className="text-[#727CFF]">Email *</Label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => updateFormData('email', e.target.value)}
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                    placeholder="your@email.com"
                  />
                </div>
                <div>
                  <Label className="text-[#727CFF]">Phone Number</Label>
                  <Input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => updateFormData('phone', e.target.value)}
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                    placeholder="(555) 123-4567"
                  />
                </div>
              </div>
            )}

            {/* Step 1: Goals & Intentions */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Your Goals & Intentions</h3>
                <div>
                  <Label className="text-[#727CFF] mb-3 block">What is your primary goal? *</Label>
                  <RadioGroup value={formData.primary_goal} onValueChange={(val) => updateFormData('primary_goal', val)}>
                    <div className="space-y-3">
                      {[
                        'Healing from trauma or past experiences',
                        'Personal growth and self-discovery',
                        'Spiritual exploration and connection',
                        'Managing depression or anxiety',
                        'Breaking unhealthy patterns or addictions',
                        'Enhancing creativity and consciousness',
                        'Other'
                      ].map(option => (
                        <div key={option} className="flex items-center space-x-3 bg-white/[0.04] p-3 rounded-lg">
                          <RadioGroupItem value={option} id={option} />
                          <Label htmlFor={option} className="text-white/80 cursor-pointer flex-1">{option}</Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                </div>
                <div>
                  <Label className="text-[#727CFF]">Tell us more about your specific intentions</Label>
                  <Textarea
                    value={formData.specific_intentions}
                    onChange={(e) => updateFormData('specific_intentions', e.target.value)}
                    className="bg-white/[0.05] border-white/[0.08] text-white h-24"
                    placeholder="What are you hoping to explore or heal through this journey?"
                  />
                </div>
              </div>
            )}

            {/* Step 2: Experience Level */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Your Experience Level</h3>
                <div>
                  <Label className="text-[#727CFF] mb-3 block">How would you describe your psychedelic experience? *</Label>
                  <RadioGroup value={formData.psychedelic_experience} onValueChange={(val) => updateFormData('psychedelic_experience', val)}>
                    <div className="space-y-3">
                      {[
                        'Complete beginner - No experience',
                        'Curious explorer - 1-2 experiences',
                        'Intermediate - 3-10 experiences',
                        'Experienced - 10+ experiences',
                        'Regular practitioner'
                      ].map(option => (
                        <div key={option} className="flex items-center space-x-3 bg-white/[0.04] p-3 rounded-lg">
                          <RadioGroupItem value={option} id={option} />
                          <Label htmlFor={option} className="text-white/80 cursor-pointer flex-1">{option}</Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                </div>
                <div>
                  <Label className="text-[#727CFF] mb-3 block">Which substances have you worked with? (Select all that apply)</Label>
                  <div className="space-y-2">
                    {[
                      'Psilocybin (Magic Mushrooms)',
                      'LSD',
                      'Ayahuasca',
                      'MDMA',
                      '5-MeO-DMT (Bufo)',
                      'San Pedro/Peyote',
                      'Ketamine',
                      'Cannabis',
                      'None yet'
                    ].map(substance => (
                      <div key={substance} className="flex items-center space-x-3 bg-white/[0.04] p-3 rounded-lg">
                        <Checkbox
                          id={substance}
                          checked={formData.substances_tried.includes(substance)}
                          onCheckedChange={() => toggleArrayValue('substances_tried', substance)}
                        />
                        <Label htmlFor={substance} className="text-white/80 cursor-pointer flex-1">{substance}</Label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Current State */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Your Current State</h3>
                <div>
                  <Label className="text-[#727CFF] mb-3 block">What challenges are you currently facing? (Select all that apply)</Label>
                  <div className="space-y-2">
                    {[
                      'Depression',
                      'Anxiety',
                      'PTSD or trauma',
                      'Addiction or dependencies',
                      'Grief or loss',
                      'Relationship issues',
                      'Life transitions',
                      'Existential questions',
                      'Creative blocks',
                      'None in particular'
                    ].map(challenge => (
                      <div key={challenge} className="flex items-center space-x-3 bg-white/[0.04] p-3 rounded-lg">
                        <Checkbox
                          id={challenge}
                          checked={formData.current_challenges.includes(challenge)}
                          onCheckedChange={() => toggleArrayValue('current_challenges', challenge)}
                        />
                        <Label htmlFor={challenge} className="text-white/80 cursor-pointer flex-1">{challenge}</Label>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <Label className="text-[#727CFF]">Mental health considerations (confidential)</Label>
                  <Textarea
                    value={formData.mental_health_considerations}
                    onChange={(e) => updateFormData('mental_health_considerations', e.target.value)}
                    className="bg-white/[0.05] border-white/[0.08] text-white h-20"
                    placeholder="Any diagnoses, therapy history, or mental health information relevant to your journey"
                  />
                </div>
                <div>
                  <Label className="text-[#727CFF]">Current medications (if any)</Label>
                  <Input
                    value={formData.medications}
                    onChange={(e) => updateFormData('medications', e.target.value)}
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                    placeholder="List any medications you're currently taking"
                  />
                </div>
              </div>
            )}

            {/* Step 4: Preferences */}
            {currentStep === 5 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Your Preferences</h3>
                <div>
                  <Label className="text-[#727CFF] mb-3 block">Preferred setting *</Label>
                  <RadioGroup value={formData.preferred_setting} onValueChange={(val) => updateFormData('preferred_setting', val)}>
                    <div className="space-y-3">
                      {[
                        'Clinical/Medical setting',
                        'Retreat or ceremonial space',
                        'Private home-based',
                        'Nature-based outdoor',
                        'Open to recommendations'
                      ].map(option => (
                        <div key={option} className="flex items-center space-x-3 bg-white/[0.04] p-3 rounded-lg">
                          <RadioGroupItem value={option} id={option} />
                          <Label htmlFor={option} className="text-white/80 cursor-pointer flex-1">{option}</Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                </div>
                <div>
                  <Label className="text-[#727CFF] mb-3 block">Do you prefer group or individual sessions? *</Label>
                  <RadioGroup value={formData.group_or_individual} onValueChange={(val) => updateFormData('group_or_individual', val)}>
                    <div className="space-y-3">
                      {[
                        'Individual/private sessions only',
                        'Small group (4-8 people)',
                        'Larger ceremony group',
                        'Open to either',
                        'Not sure yet'
                      ].map(option => (
                        <div key={option} className="flex items-center space-x-3 bg-white/[0.04] p-3 rounded-lg">
                          <RadioGroupItem value={option} id={option} />
                          <Label htmlFor={option} className="text-white/80 cursor-pointer flex-1">{option}</Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                </div>
                <div>
                  <Label className="text-[#727CFF] mb-3 block">Are you willing to travel? *</Label>
                  <RadioGroup value={formData.travel_willingness} onValueChange={(val) => updateFormData('travel_willingness', val)}>
                    <div className="space-y-3">
                      {[
                        'Local only (within my area)',
                        'Regional (within my state)',
                        'National (anywhere in the country)',
                        'International (open to travel abroad)'
                      ].map(option => (
                        <div key={option} className="flex items-center space-x-3 bg-white/[0.04] p-3 rounded-lg">
                          <RadioGroupItem value={option} id={option} />
                          <Label htmlFor={option} className="text-white/80 cursor-pointer flex-1">{option}</Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                </div>
              </div>
            )}

            {/* Step 5: Commitment */}
            {currentStep === 6 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Timeline & Commitment</h3>
                <div>
                  <Label className="text-[#727CFF] mb-3 block">When are you hoping to begin? *</Label>
                  <RadioGroup value={formData.timeline} onValueChange={(val) => updateFormData('timeline', val)}>
                    <div className="space-y-3">
                      {[
                        'Within the next month',
                        '1-3 months',
                        '3-6 months',
                        '6+ months',
                        'Just exploring options'
                      ].map(option => (
                        <div key={option} className="flex items-center space-x-3 bg-white/[0.04] p-3 rounded-lg">
                          <RadioGroupItem value={option} id={option} />
                          <Label htmlFor={option} className="text-white/80 cursor-pointer flex-1">{option}</Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                </div>
                <div>
                  <Label className="text-[#727CFF] mb-3 block">Budget range (for full experience including preparation & integration) *</Label>
                  <RadioGroup value={formData.budget_range} onValueChange={(val) => updateFormData('budget_range', val)}>
                    <div className="space-y-3">
                      {[
                        'Under $1,000',
                        '$1,000 - $3,000',
                        '$3,000 - $5,000',
                        '$5,000 - $10,000',
                        '$10,000+',
                        'Unsure/Flexible'
                      ].map(option => (
                        <div key={option} className="flex items-center space-x-3 bg-white/[0.04] p-3 rounded-lg">
                          <RadioGroupItem value={option} id={option} />
                          <Label htmlFor={option} className="text-white/80 cursor-pointer flex-1">{option}</Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                </div>
                <div>
                  <Label className="text-[#727CFF]">Anything else you'd like us to know?</Label>
                  <Textarea
                    value={formData.additional_notes}
                    onChange={(e) => updateFormData('additional_notes', e.target.value)}
                    className="bg-white/[0.05] border-white/[0.08] text-white h-24"
                    placeholder="Questions, concerns, or additional context about your journey..."
                  />
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation Buttons */}
        <div className="flex gap-3 mt-8 pt-6 border-t border-white/[0.08]">
          {currentStep > 1 && (
            <Button
              onClick={handleBack}
              variant="outline"
              className="border-white/[0.08] text-[#727CFF]"
              disabled={submitting}
            >
              <ChevronLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          )}
          
          {currentStep < totalSteps ? (
            <Button
              onClick={handleNext}
              className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              Next
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              className="flex-1 bg-gradient-to-r from-[#3210FC] to-[#727CFF] hover:from-[#2808d4] hover:to-[#5a6ce6] text-white"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  Submit Assessment
                  <CheckCircle className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}