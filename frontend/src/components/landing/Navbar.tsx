import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Menu, X, ArrowRight } from 'lucide-react';
import { ProhoriBrand } from '@/components/brand/ProhoriBrand';
import { useAuth } from '@/contexts/AuthContext';

export default function Navbar() {
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, user } = useAuth();
  const isClientAdmin = user?.role === 'client_admin';
  const workspacePath = isAdmin ? '/admin' : isClientAdmin ? '/company-workspace' : '/chat';
  const workspaceLabel = isAdmin ? 'Admin Console' : isClientAdmin ? 'Organization Console' : 'Back to Workspace';
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const links = [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'API Quickstart', href: '/developers' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'FAQ', href: '#faq' },
  ];

  const scrollToSection = (href: string) => {
    if (href.startsWith('/')) {
      navigate(href);
      setMobileMenuOpen(false);
      return;
    }
    const element = document.querySelector(href);
    if (element) {
      element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      setMobileMenuOpen(false);
    } else {
      navigate(`/${href}`);
      setMobileMenuOpen(false);
    }
  };

  return (
    <>
      <motion.nav
        className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
        initial={reduceMotion ? false : { y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
        style={{
          backgroundColor: scrolled ? 'rgba(255, 255, 255, 0.94)' : 'transparent',
          backdropFilter: scrolled ? 'blur(16px)' : 'none',
          borderBottom: scrolled ? '1px solid rgba(226, 232, 240, 0.9)' : '1px solid transparent',
        }}
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            {/* Logo */}
            <button
              onClick={() => {
                if (window.location.pathname !== '/') navigate('/');
                else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-2.5 group focus-ring-premium"
            >
              <ProhoriBrand size="sm" subtitle="AI security gateway" />
            </button>

            {/* Desktop Links */}
            <div className="hidden lg:flex items-center gap-1">
              {links.map((link) => (
                <button
                  key={link.label}
                  onClick={() => scrollToSection(link.href)}
                  className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary transition-colors duration-200 focus-ring-premium rounded-lg"
                >
                  {link.label}
                </button>
              ))}
            </div>

            {/* Desktop CTAs */}
            <div className="hidden lg:flex items-center gap-3">
              {isAuthenticated ? (
                <>
                  <button
                    onClick={() => navigate('/billing')}
                    className="px-5 py-2.5 text-sm font-medium text-text-secondary hover:text-text-primary border border-border-base rounded-lg transition-all hover:border-violet/50 focus-ring-premium"
                  >
                    Billing
                  </button>
                  <motion.button
                    onClick={() => navigate(workspacePath)}
                    className="px-5 py-2.5 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet to-magenta shadow-glow-sm hover:shadow-glow focus-ring-premium flex items-center gap-2"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    {workspaceLabel}
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => navigate('/login')}
                    className="px-5 py-2.5 text-sm font-medium text-text-secondary hover:text-text-primary border border-border-base rounded-lg transition-all hover:border-violet/50 focus-ring-premium"
                  >
                    Sign In
                  </button>
                  <motion.button
                    onClick={() => navigate('/login')}
                    className="px-5 py-2.5 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet to-magenta shadow-glow-sm hover:shadow-glow focus-ring-premium flex items-center gap-2"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    Get Started
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-text-secondary hover:text-text-primary focus-ring-premium rounded-lg"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </motion.nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 lg:hidden bg-background pt-24 px-6"
          >
            <div className="space-y-2">
              {links.map((link) => (
                <button
                  key={link.label}
                  onClick={() => scrollToSection(link.href)}
                  className="w-full text-left px-4 py-3 text-base font-medium text-text-secondary hover:text-text-primary hover:bg-surface rounded-lg transition-colors"
                >
                  {link.label}
                </button>
              ))}
            </div>
            <div className="mt-6 space-y-3">
              {isAuthenticated ? (
                <>
                  <button
                    onClick={() => {
                      navigate('/billing');
                      setMobileMenuOpen(false);
                    }}
                    className="w-full px-5 py-3 text-base font-medium text-text-secondary border border-border-base rounded-lg hover:border-violet/50 transition-all"
                  >
                    Billing
                  </button>
                  <button
                    onClick={() => {
                      navigate(workspacePath);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full px-5 py-3 text-base font-semibold text-white rounded-lg bg-gradient-to-r from-violet to-magenta flex items-center justify-center gap-2"
                  >
                    {workspaceLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      navigate('/login');
                      setMobileMenuOpen(false);
                    }}
                    className="w-full px-5 py-3 text-base font-medium text-text-secondary border border-border-base rounded-lg hover:border-violet/50 transition-all"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => {
                      navigate('/login');
                      setMobileMenuOpen(false);
                    }}
                    className="w-full px-5 py-3 text-base font-semibold text-white rounded-lg bg-gradient-to-r from-violet to-magenta flex items-center justify-center gap-2"
                  >
                    Get Started
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
