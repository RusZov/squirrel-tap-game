import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Dimensions,
  Vibration,
  Animated,
  Modal,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Константы игры
const SQUIRREL_SIZE = 80;
const EDGE_MARGIN = 50;
const INITIAL_JUMP_INTERVAL = 1200; // мс
const MIN_JUMP_INTERVAL = 500; // мс
const LIVES_COUNT = 3;

// Компонент белки с анимацией появления
const Squirrel = ({ position, onPress, visible }) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 50,
        bounciness: 4,
      }).start();
    } else {
      scaleAnim.setValue(0);
    }
  }, [visible, position]);

  return (
    <TouchableOpacity
      style={[
        styles.squirrelContainer,
        {
          left: position.x,
          top: position.y,
          opacity: visible ? 1 : 0,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!visible}
    >
      <Animated.View
        style={[
          styles.squirrel,
          {
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <Text style={styles.squirrelEmoji}>🐿️</Text>
      </Animated.View>
    </TouchableOpacity>
  );
};

// Компонент счётчика очков и жизней
const ScoreBoard = ({ score, lives }) => {
  return (
    <View style={styles.scoreBoard}>
      <View style={styles.scoreItem}>
        <Text style={styles.scoreLabel}>Очки:</Text>
        <Text style={styles.scoreValue}>{score}</Text>
      </View>
      <View style={styles.scoreItem}>
        <Text style={styles.scoreLabel}>Жизни:</Text>
        <View style={styles.livesContainer}>
          {Array.from({ length: LIVES_COUNT }).map((_, index) => (
            <Text key={index} style={styles.lifeIcon}>
              {index < lives ? '❤️' : '🖤'}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
};

// Компонент таймера (прогресс-бар)
const Timer = ({ interval, isActive }) => {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!isActive) {
      setProgress(100);
      return;
    }

    setProgress(100);
    const startTime = Date.now();

    const timerInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 100 - (elapsed / interval) * 100);
      setProgress(remaining);

      if (remaining <= 0) {
        clearInterval(timerInterval);
      }
    }, 50);

    return () => clearInterval(timerInterval);
  }, [interval, isActive]);

  return (
    <View style={styles.timerContainer}>
      <View style={styles.timerBarBackground}>
        <View
          style={[
            styles.timerBarFill,
            {
              width: `${progress}%`,
              backgroundColor: progress > 50 ? '#4CAF50' : progress > 20 ? '#FF9800' : '#f44336',
            },
          ]}
        />
      </View>
    </View>
  );
};

// Модальное окно конца игры
const GameOver = ({ score, highScore, onRestart }) => {
  return (
    <Modal
      transparent={true}
      animationType="fade"
      visible={true}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.gameOverContainer}>
          <Text style={styles.gameOverTitle}>Game Over!</Text>
          <Text style={styles.gameOverScore}>Твой счёт: {score}</Text>
          <Text style={styles.highScoreText}>Рекорд: {highScore}</Text>
          <TouchableOpacity style={styles.restartButton} onPress={onRestart}>
            <Text style={styles.restartButtonText}>Play Again 🎮</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// Главный компонент приложения
export default function App() {
  const [gameState, setGameState] = useState('menu');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES_COUNT);
  const [squirrelPosition, setSquirrelPosition] = useState({ x: 0, y: 0 });
  const [jumpInterval, setJumpInterval] = useState(INITIAL_JUMP_INTERVAL);
  const [isSquirrelVisible, setIsSquirrelVisible] = useState(false);
  const [highScore, setHighScore] = useState(0);
  
  const jumpTimerRef = useRef(null);

  useEffect(() => {
    loadHighScore();
  }, []);

  const loadHighScore = async () => {
    try {
      const savedScore = await AsyncStorage.getItem('@squirrel_highscore');
      if (savedScore !== null) {
        setHighScore(parseInt(savedScore, 10));
      }
    } catch (error) {
      console.error('Error loading high score:', error);
    }
  };

  const saveHighScore = async (newScore) => {
    try {
      if (newScore > highScore) {
        await AsyncStorage.setItem('@squirrel_highscore', newScore.toString());
        setHighScore(newScore);
      }
    } catch (error) {
      console.error('Error saving high score:', error);
    }
  };

  const getRandomPosition = useCallback(() => {
    const maxX = SCREEN_WIDTH - SQUIRREL_SIZE - EDGE_MARGIN;
    const maxY = SCREEN_HEIGHT - SQUIRREL_SIZE - EDGE_MARGIN - 100;
    
    const x = Math.random() * (maxX - EDGE_MARGIN) + EDGE_MARGIN;
    const y = Math.random() * (maxY - EDGE_MARGIN) + EDGE_MARGIN + 80;
    
    return { x, y };
  }, []);

  const handleSquirrelPress = useCallback(() => {
    if (gameState !== 'playing') return;

    Vibration.vibrate(50);

    const newScore = score + 1;
    setScore(newScore);

    if (newScore % 10 === 0) {
      setJumpInterval((prev) => Math.max(MIN_JUMP_INTERVAL, prev - 50));
    }

    setSquirrelPosition(getRandomPosition());
    resetJumpTimer();
  }, [gameState, score, getRandomPosition]);

  const resetJumpTimer = useCallback(() => {
    if (jumpTimerRef.current) {
      clearTimeout(jumpTimerRef.current);
    }

    jumpTimerRef.current = setTimeout(() => {
      handleMissedJump();
    }, jumpInterval);
  }, [jumpInterval]);

  const handleMissedJump = useCallback(() => {
    if (gameState !== 'playing') return;

    const newLives = lives - 1;
    setLives(newLives);

    Vibration.vibrate(100);

    if (newLives <= 0) {
      endGame();
    } else {
      setSquirrelPosition(getRandomPosition());
      resetJumpTimer();
    }
  }, [gameState, lives, getRandomPosition, resetJumpTimer]);

  const startGame = useCallback(() => {
    setGameState('playing');
    setScore(0);
    setLives(LIVES_COUNT);
    setJumpInterval(INITIAL_JUMP_INTERVAL);
    setSquirrelPosition(getRandomPosition());
    setIsSquirrelVisible(true);
  }, [getRandomPosition]);

  const endGame = useCallback(() => {
    setGameState('gameover');
    setIsSquirrelVisible(false);
    
    if (jumpTimerRef.current) {
      clearTimeout(jumpTimerRef.current);
    }

    saveHighScore(score);
  }, [score]);

  useEffect(() => {
    if (gameState === 'playing' && isSquirrelVisible) {
      resetJumpTimer();
    }

    return () => {
      if (jumpTimerRef.current) {
        clearTimeout(jumpTimerRef.current);
      }
    };
  }, [gameState, isSquirrelVisible, jumpInterval, resetJumpTimer]);

  if (gameState === 'menu') {
    return (
      <View style={styles.container}>
        <View style={styles.menuContainer}>
          <Text style={styles.title}>🐿️ Белочку поймай!</Text>
          <Text style={styles.subtitle}>Аркадная игра на реакцию</Text>
          
          {highScore > 0 && (
            <View style={styles.highScoreBox}>
              <Text style={styles.highScoreLabel}>Твой рекорд:</Text>
              <Text style={styles.highScoreValue}>{highScore}</Text>
            </View>
          )}

          <TouchableOpacity style={styles.startButton} onPress={startGame}>
            <Text style={styles.startButtonText}>Начать игру ▶️</Text>
          </TouchableOpacity>

          <View style={styles.instructions}>
            <Text style={styles.instructionTitle}>Как играть:</Text>
            <Text style={styles.instructionText}>• Нажимай на белку 🐿️ пока она не прыгнула</Text>
            <Text style={styles.instructionText}>• Каждый промах = -1 жизнь ❤️</Text>
            <Text style={styles.instructionText}>• Каждые 10 очков игра ускоряется! ⚡</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScoreBoard score={score} lives={lives} />
      
      <Timer interval={jumpInterval} isActive={gameState === 'playing'} />

      <View style={styles.gameArea}>
        <Squirrel
          position={squirrelPosition}
          onPress={handleSquirrelPress}
          visible={isSquirrelVisible}
        />
      </View>

      {gameState === 'gameover' && (
        <GameOver
          score={score}
          highScore={highScore}
          onRestart={startGame}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#4CAF50',
  },
  menuContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 18,
    color: '#E8F5E9',
    marginBottom: 30,
    textAlign: 'center',
  },
  highScoreBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 15,
    marginBottom: 30,
    alignItems: 'center',
  },
  highScoreLabel: {
    fontSize: 16,
    color: '#E8F5E9',
  },
  highScoreValue: {
    fontSize: 42,
    fontWeight: 'bold',
    color: '#FFD700',
  },
  startButton: {
    backgroundColor: '#FF9800',
    paddingHorizontal: 40,
    paddingVertical: 20,
    borderRadius: 30,
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  startButtonText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  instructions: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    padding: 20,
    borderRadius: 15,
    width: '100%',
  },
  instructionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 10,
    textAlign: 'center',
  },
  instructionText: {
    fontSize: 16,
    color: '#E8F5E9',
    marginVertical: 5,
    textAlign: 'center',
  },
  scoreBoard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginRight: 10,
  },
  scoreValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFD700',
  },
  livesContainer: {
    flexDirection: 'row',
  },
  lifeIcon: {
    fontSize: 24,
    marginHorizontal: 2,
  },
  timerContainer: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  timerBarBackground: {
    height: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  timerBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  gameArea: {
    flex: 1,
    position: 'relative',
  },
  squirrelContainer: {
    position: 'absolute',
    width: SQUIRREL_SIZE,
    height: SQUIRREL_SIZE,
    zIndex: 10,
  },
  squirrel: {
    width: SQUIRREL_SIZE,
    height: SQUIRREL_SIZE,
    borderRadius: SQUIRREL_SIZE / 2,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  squirrelEmoji: {
    fontSize: 50,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameOverContainer: {
    backgroundColor: '#fff',
    padding: 40,
    borderRadius: 20,
    alignItems: 'center',
    width: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  gameOverTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#f44336',
    marginBottom: 20,
  },
  gameOverScore: {
    fontSize: 24,
    color: '#333',
    marginBottom: 10,
  },
  highScoreText: {
    fontSize: 18,
    color: '#666',
    marginBottom: 30,
  },
  restartButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
  },
  restartButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
});
