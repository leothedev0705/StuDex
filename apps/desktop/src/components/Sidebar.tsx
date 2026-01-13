import { LayoutDashboard, Grid3x3, Settings, FileText, Folder, Calendar, Lightbulb, BarChart3, Wrench, FileEdit, Puzzle, Network } from 'lucide-react';
import { motion } from 'framer-motion';

const navItems = [
  { icon: LayoutDashboard, label: '08', active: true },
  { icon: Grid3x3, label: '' },
  { icon: Settings, label: '' },
  { icon: FileText, label: '' },
  { icon: Folder, label: '' },
  { icon: Calendar, label: '' },
  { icon: Lightbulb, label: '' },
  { icon: BarChart3, label: '' },
  { icon: Wrench, label: '' },
  { icon: FileEdit, label: '' },
  { icon: Puzzle, label: '' },
  { icon: Network, label: '' },
];

export default function Sidebar() {
  return (
    <motion.aside
      initial={{ x: -20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      className="w-20 bg-[#2A2A2A] flex flex-col items-center py-6 space-y-6"
    >
      {navItems.map((item, index) => {
        const Icon = item.icon;
        const isActive = item.active;
        
        return (
          <motion.button
            key={index}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className={`
              w-12 h-12 flex items-center justify-center rounded-lg transition-colors
              ${isActive ? 'bg-white text-black' : 'text-white hover:bg-white/10'}
            `}
            title={item.label || `Menu ${index + 1}`}
          >
            <Icon className="w-6 h-6" />
            {item.label && (
              <span className="ml-1 text-xs font-semibold">{item.label}</span>
            )}
          </motion.button>
        );
      })}
    </motion.aside>
  );
}
