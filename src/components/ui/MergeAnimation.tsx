import { motion } from "framer-motion";

interface MergeAnimationProps {
  personaImage: string;
  templateImage: string;
}

export const MergeAnimation = ({ personaImage, templateImage }: MergeAnimationProps) => {
  return (
    <div className="relative w-full h-64 flex items-center justify-center">
      {/* Connection line with glow */}
      <motion.div
        className="absolute w-32 h-1 bg-gradient-to-r from-cyan-500 via-blue-500 to-cyan-500 rounded-full"
        animate={{
          scaleX: [0.5, 1, 0.5],
          opacity: [0.5, 1, 0.5],
        }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Center fusion effect */}
      <motion.div
        className="absolute w-16 h-16 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600"
        animate={{
          scale: [1, 1.3, 1],
          opacity: [0.3, 0.6, 0.3],
        }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{ filter: "blur(20px)" }}
      />

      {/* Persona Image (Left) */}
      <motion.div
        className="absolute left-1/4 transform -translate-x-1/2"
        animate={{
          x: [0, 20, 0],
        }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        <div className="relative">
          <motion.div
            className="absolute inset-0 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600"
            animate={{ opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            style={{ filter: "blur(15px)" }}
          />
          <div className="relative w-24 h-24 rounded-xl overflow-hidden border-2 border-primary/50 bg-card">
            <img
              src={personaImage}
              alt="Persona"
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-center text-sm text-muted-foreground mt-2">Persona</p>
        </div>
      </motion.div>

      {/* Template Image (Right) */}
      <motion.div
        className="absolute right-1/4 transform translate-x-1/2"
        animate={{
          x: [0, -20, 0],
        }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        <div className="relative">
          <motion.div
            className="absolute inset-0 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600"
            animate={{ opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 1.5, repeat: Infinity, delay: 0.5 }}
            style={{ filter: "blur(15px)" }}
          />
          <div className="relative w-24 h-24 rounded-xl overflow-hidden border-2 border-accent/50 bg-card">
            <img
              src={templateImage}
              alt="Template"
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-center text-sm text-muted-foreground mt-2">Template</p>
        </div>
      </motion.div>

      {/* Particles */}
      {[...Array(6)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-2 h-2 rounded-full bg-primary"
          initial={{ x: -100, opacity: 0 }}
          animate={{
            x: [-100, 100],
            opacity: [0, 1, 0],
            y: Math.sin(i) * 30,
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            delay: i * 0.2,
            ease: "linear",
          }}
        />
      ))}
    </div>
  );
};
