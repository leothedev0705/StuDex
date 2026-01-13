import { motion } from 'framer-motion';
import { Card, CardContent } from './ui/card';
import { BarChart3, Briefcase, Clock, Users, TrendingUp, TrendingDown } from 'lucide-react';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from './ui/select';

interface MetricCardProps {
  icon: React.ElementType;
  title: string;
  value: string;
  trend: {
    direction: 'up' | 'down';
    percentage: string;
    label: string;
  };
  delay?: number;
}

function MetricCard({ icon: Icon, title, value, trend, delay = 0 }: MetricCardProps) {
  const TrendIcon = trend.direction === 'up' ? TrendingUp : TrendingDown;
  const trendColor = trend.direction === 'up' ? 'text-green-600' : 'text-red-600';

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay }}
    >
      <Card className="hover:shadow-lg transition-shadow">
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center">
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
              </div>
              <p className="text-2xl font-bold text-foreground mb-2">{value}</p>
              <div className={`flex items-center gap-1 text-sm ${trendColor}`}>
                <TrendIcon className="w-4 h-4" />
                <span>{trend.percentage} {trend.label}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function Overview() {
  const metrics = [
    {
      icon: BarChart3,
      title: 'Total revenue',
      value: '$53,00989',
      trend: { direction: 'up' as const, percentage: '2%', label: 'increase from last month' },
    },
    {
      icon: Briefcase,
      title: 'Projects',
      value: '95 /100',
      trend: { direction: 'down' as const, percentage: '10%', label: 'decrease from last month' },
    },
    {
      icon: Clock,
      title: 'Time spent',
      value: '1022 /1300 Hrs',
      trend: { direction: 'up' as const, percentage: '8%', label: 'increase from last month' },
    },
    {
      icon: Users,
      title: 'Resources',
      value: '101 /120',
      trend: { direction: 'up' as const, percentage: '2%', label: 'increase from last month' },
    },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <motion.h2
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="text-4xl font-bold text-foreground"
        >
          Overview
        </motion.h2>
        <Select defaultValue="30">
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select period" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
            <SelectItem value="365">Last year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric, index) => (
          <MetricCard key={metric.title} {...metric} delay={index * 0.1} />
        ))}
      </div>
    </div>
  );
}
