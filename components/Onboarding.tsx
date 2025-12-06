import React, { useState } from 'react';
import { UserContext } from '../types';
import { ArrowRight, Briefcase, Building, FileText, Link as LinkIcon } from 'lucide-react';

interface OnboardingProps {
  onComplete: (context: UserContext) => void;
  onCancel?: () => void;
  isFirstApp: boolean;
}

const Onboarding: React.FC<OnboardingProps> = ({ onComplete, onCancel, isFirstApp }) => {
  const [formData, setFormData] = useState<UserContext>({
    role: '',
    company: '',
    experienceLevel: 'Mid-Level',
    resumeText: '',
    jobDescription: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.role && formData.company) {
      onComplete(formData);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 font-sans animate-in fade-in zoom-in-95 duration-300">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl border border-slate-200 p-8 md:p-10 relative">
        {!isFirstApp && onCancel && (
            <button onClick={onCancel} className="absolute top-6 right-6 text-sm text-slate-500 hover:text-slate-800">Cancel</button>
        )}
        
        <div className="text-center mb-8">
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
                {isFirstApp ? "Welcome to Hireo" : "New Application"}
            </h1>
            <p className="text-slate-500">
                {isFirstApp ? "Your AI-powered interview copilot. Let's set up your first target." : "Add a new company to your dashboard."}
            </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Target Company</label>
                    <div className="relative">
                        <Building className="absolute left-3 top-3 w-5 h-5 text-slate-400" />
                        <input 
                            type="text" 
                            required
                            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="e.g. Netflix"
                            value={formData.company}
                            onChange={(e) => setFormData({...formData, company: e.target.value})}
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Target Role</label>
                    <div className="relative">
                        <Briefcase className="absolute left-3 top-3 w-5 h-5 text-slate-400" />
                        <input 
                            type="text" 
                            required
                            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="e.g. Senior Backend Engineer"
                            value={formData.role}
                            onChange={(e) => setFormData({...formData, role: e.target.value})}
                        />
                    </div>
                </div>
            </div>

            <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Experience Level</label>
                <select 
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                    value={formData.experienceLevel}
                    onChange={(e) => setFormData({...formData, experienceLevel: e.target.value})}
                >
                    <option>Entry Level (0-2 years)</option>
                    <option>Mid-Level (3-5 years)</option>
                    <option>Senior (5-8 years)</option>
                    <option>Staff/Principal (8+ years)</option>
                    <option>Executive</option>
                </select>
            </div>

            <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Job Description / Posting Link
                    <span className="ml-2 text-xs font-normal text-slate-400">(Optional but Recommended)</span>
                </label>
                <div className="relative">
                    <LinkIcon className="absolute left-3 top-3 w-5 h-5 text-slate-400" />
                    <textarea 
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none resize-none h-24 text-sm"
                        placeholder="Paste the job description or the URL here..."
                        value={formData.jobDescription}
                        onChange={(e) => setFormData({...formData, jobDescription: e.target.value})}
                    />
                </div>
            </div>

            <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Resume / CV Text
                </label>
                <div className="relative">
                    <FileText className="absolute left-3 top-3 w-5 h-5 text-slate-400" />
                    <textarea 
                        required
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none resize-none h-32 text-sm"
                        placeholder="Paste your resume content to help us find gaps and relevant questions..."
                        value={formData.resumeText}
                        onChange={(e) => setFormData({...formData, resumeText: e.target.value})}
                    />
                </div>
            </div>

            <button 
                type="submit"
                className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg hover:shadow-slate-200 mt-4"
            >
                {isFirstApp ? "Start Preparation" : "Create Application"} <ArrowRight className="w-5 h-5" />
            </button>
        </form>
      </div>
    </div>
  );
};

export default Onboarding;
