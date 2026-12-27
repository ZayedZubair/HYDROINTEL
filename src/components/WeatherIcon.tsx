import React from 'react';
import {
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  CloudLightning,
} from 'lucide-react';
import type { WeatherIconKey } from '../types';

interface WeatherIconProps {
  icon: WeatherIconKey;
  className?: string;
}

export const WeatherIcon: React.FC<WeatherIconProps> = ({ icon, className = 'w-5 h-5' }) => {
  switch (icon) {
    case 'clear':
      return <Sun className={`${className} text-amber-400`} />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-sky-400`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-slate-400`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-400`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-400`} />;
    case 'rain':
      return <CloudRain className={`${className} text-[#28A7E8]`} />;
    case 'heavy-rain':
      return <CloudRainWind className={`${className} text-orange-400`} />;
    case 'snow':
      return <CloudSnow className={`${className} text-cyan-200`} />;
    case 'thunderstorm':
      return <CloudLightning className={`${className} text-amber-500`} />;
    default:
      return <Cloud className={`${className} text-slate-400`} />;
  }
};
