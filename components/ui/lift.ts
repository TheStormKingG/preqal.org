import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';

/* The site's two answers to a mouse, in one place: a button rises and grows a
   little, a card rises. Spread on any motion element. */
export const liftButton = {
  whileHover: { scale: 1.04, y: -2 },
  whileTap: { scale: 0.97 },
  transition: { type: 'spring', stiffness: 340, damping: 22 },
} as const;

export const liftCard = {
  whileHover: { y: -4 },
  whileTap: { scale: 0.99 },
  transition: { type: 'spring', stiffness: 260, damping: 22 },
} as const;

/** A router link that can take either. */
export const MotionLink = motion.create(Link);
