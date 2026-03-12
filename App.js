import React, { useState, useEffect, useCallback } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  StatusBar,
  Dimensions,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import uuid from 'react-native-uuid';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

// ==================== КОНСТАНТЫ ====================
const TASK_TYPES = {
  HARD: 'Сложная',
  EASY: 'Лёгкая',
};

const STORAGE_KEYS = {
  TASKS: '@tasks',
  TASK_HISTORY: '@task_history',
  ENERGY_MAP: '@energy_map',
  ENERGY_FACTORS: '@energy_factors',
  FACTOR_WEIGHTS: '@factor_weights',
};

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

// Факторы энергии с балльной системой (0-10)
const ENERGY_FACTORS = [
  { 
    id: 'sleep', 
    label: 'Сон', 
    icon: 'sleep',
    description: 'Качество и продолжительность сна',
    unit: 'часов',
    min: 0,
    max: 10,
    baseWeight: 0.3,
    color: '#7c4dff'
  },
  { 
    id: 'food', 
    label: 'Питание', 
    icon: 'food',
    description: 'Сбалансированность и регулярность',
    unit: 'баллов',
    min: 0,
    max: 10,
    baseWeight: 0.15,
    color: '#4ade80'
  },
  { 
    id: 'water', 
    label: 'Вода', 
    icon: 'water',
    description: 'Уровень гидратации',
    unit: 'литров',
    min: 0,
    max: 10,
    baseWeight: 0.1,
    color: '#60a5fa'
  },
  { 
    id: 'sport', 
    label: 'Активность', 
    icon: 'run',
    description: 'Физическая нагрузка',
    unit: 'баллов',
    min: 0,
    max: 10,
    baseWeight: 0.1,
    color: '#fbbf24'
  },
  { 
    id: 'stress', 
    label: 'Стресс', 
    icon: 'brain',
    description: 'Уровень стресса',
    unit: 'баллов',
    min: 0,
    max: 10,
    baseWeight: 0.15,
    color: '#f87171'
  },
  { 
    id: 'coffee', 
    label: 'Кофеин', 
    icon: 'coffee',
    description: 'Стимуляторы',
    unit: 'чашек',
    min: 0,
    max: 10,
    baseWeight: 0.05,
    color: '#a78bfa'
  },
  { 
    id: 'light', 
    label: 'Освещение', 
    icon: 'white-balance-sunny',
    description: 'Качество освещения',
    unit: 'баллов',
    min: 0,
    max: 10,
    baseWeight: 0.05,
    color: '#fcd34d'
  },
  { 
    id: 'health', 
    label: 'Самочувствие', 
    icon: 'heart-pulse',
    description: 'Общее состояние здоровья',
    unit: 'баллов',
    min: 0,
    max: 10,
    baseWeight: 0.1,
    color: '#ec4899'
  }
];

// Начальные значения факторов (5 баллов - среднее)
const defaultFactors = ENERGY_FACTORS.reduce((acc, factor) => {
  acc[factor.id] = 5;
  return acc;
}, {});

// Начальные веса
const defaultWeights = ENERGY_FACTORS.reduce((acc, factor) => {
  acc[factor.id] = factor.baseWeight;
  return acc;
}, {});

const defaultEnergyMap = {
  Пн: 1, Вт: 1, Ср: 1, Чт: 1, Пт: 1, Сб: 1, Вс: 1,
};

const getCurrentWeekday = () => {
  const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  return days[new Date().getDay()];
};

// ==================== КОМПОНЕНТЫ ====================

// Градиентная карточка
const GradientCard = ({ children, style, colors = ['rgba(45,35,75,0.7)', 'rgba(25,20,45,0.9)'] }) => (
  <LinearGradient
    colors={colors}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={[styles.gradientCard, style]}
  >
    {children}
  </LinearGradient>
);

// Компонент ползунка для баллов
const FactorSlider = ({ factor, value, onValueChange }) => {
  const percentage = (value / 10) * 100;
  
  return (
    <View style={styles.factorItem}>
      <View style={styles.factorHeader}>
        <View style={styles.factorTitleContainer}>
          <MaterialCommunityIcons name={factor.icon} size={24} color={factor.color} />
          <View>
            <Text style={styles.factorLabel}>{factor.label}</Text>
            <Text style={styles.factorDescription}>{factor.description}</Text>
          </View>
        </View>
        <View style={[styles.factorScoreBadge, { backgroundColor: factor.color + '20' }]}>
          <Text style={[styles.factorScoreText, { color: factor.color }]}>
            {value}/10
          </Text>
        </View>
      </View>

      {/* Прогресс бар */}
      <View style={styles.factorBarContainer}>
        <View style={[styles.factorBar, { width: `${percentage}%`, backgroundColor: factor.color }]} />
      </View>

      {/* Балльные кнопки */}
      <View style={styles.factorScoreControls}>
        {[0, 2, 4, 6, 8, 10].map(score => (
          <TouchableOpacity
            key={score}
            style={[
              styles.factorScoreButton,
              value >= score && styles.factorScoreButtonActive,
              { borderColor: factor.color }
            ]}
            onPress={() => onValueChange(score)}
          >
            <Text style={[
              styles.factorScoreButtonText,
              value >= score && { color: factor.color }
            ]}>
              {score}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Единица измерения */}
      <Text style={styles.factorUnit}>
        {factor.unit === 'часов' ? `${value} ${getHoursText(value)}` : 
         factor.unit === 'литров' ? `${value} ${getLitersText(value)}` :
         factor.unit === 'чашек' ? `${value} ${getCupsText(value)}` :
         `${value} баллов`}
      </Text>
    </View>
  );
};

// Вспомогательные функции для склонения
const getHoursText = (hours) => {
  if (hours === 1) return 'час';
  if (hours >= 2 && hours <= 4) return 'часа';
  return 'часов';
};

const getLitersText = (liters) => {
  if (liters === 1) return 'литр';
  if (liters >= 2 && liters <= 4) return 'литра';
  return 'литров';
};

const getCupsText = (cups) => {
  if (cups === 1) return 'чашка';
  if (cups >= 2 && cups <= 4) return 'чашки';
  return 'чашек';
};

// ==================== ОСНОВНОЕ ПРИЛОЖЕНИЕ ====================
export default function App() {
  const [tasks, setTasks] = useState([]);
  const [taskHistory, setTaskHistory] = useState([]);
  const [energyMap, setEnergyMap] = useState(defaultEnergyMap);
  const [factors, setFactors] = useState(defaultFactors);
  const [factorWeights, setFactorWeights] = useState(defaultWeights);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskType, setNewTaskType] = useState(TASK_TYPES.HARD);
  const [loading, setLoading] = useState(true);
  const [showFactors, setShowFactors] = useState(false);
  const [currentEnergy, setCurrentEnergy] = useState(1);

  // Расчет текущей энергии на основе баллов (0-10 -> 0.5-2.0)
  const calculateCurrentEnergy = useCallback(() => {
    let total = 0;
    let maxPossible = 0;

    ENERGY_FACTORS.forEach(factor => {
      const factorValue = factors[factor.id] || 5;
      const weight = factorWeights[factor.id] || factor.baseWeight;
      
      // Преобразуем баллы 0-10 в коэффициент 0.5-2.0
      const factorInfluence = 0.5 + (factorValue / 10) * 1.5;
      total += weight * factorInfluence;
      maxPossible += weight * 2.0;
    });

    const normalized = 0.5 + (total / maxPossible) * 1.5;
    const rounded = Number(normalized.toFixed(2));
    setCurrentEnergy(rounded);
    return rounded;
  }, [factors, factorWeights]);

  // Загрузка данных
  useEffect(() => {
    loadData();
  }, []);

  // Пересчет энергии при изменении факторов
  useEffect(() => {
    calculateCurrentEnergy();
  }, [calculateCurrentEnergy]);

  const loadData = async () => {
    try {
      const storedTasks = await AsyncStorage.getItem(STORAGE_KEYS.TASKS);
      const storedHistory = await AsyncStorage.getItem(STORAGE_KEYS.TASK_HISTORY);
      const storedEnergyMap = await AsyncStorage.getItem(STORAGE_KEYS.ENERGY_MAP);
      const storedFactors = await AsyncStorage.getItem(STORAGE_KEYS.ENERGY_FACTORS);
      const storedWeights = await AsyncStorage.getItem(STORAGE_KEYS.FACTOR_WEIGHTS);

      if (storedTasks) setTasks(JSON.parse(storedTasks));
      if (storedHistory) setTaskHistory(JSON.parse(storedHistory));
      if (storedEnergyMap) setEnergyMap(JSON.parse(storedEnergyMap));
      if (storedFactors) setFactors(JSON.parse(storedFactors));
      if (storedWeights) setFactorWeights(JSON.parse(storedWeights));
    } catch (error) {
      console.error('Ошибка загрузки:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveData = async (key, data) => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      console.error('Ошибка сохранения:', error);
    }
  };

  // Обновление фактора
  const updateFactor = (factorId, value) => {
    setFactors(prev => {
      const newFactors = { ...prev, [factorId]: value };
      saveData(STORAGE_KEYS.ENERGY_FACTORS, newFactors);
      return newFactors;
    });
  };

  // Добавление задачи
  const addTask = () => {
    if (!newTaskTitle.trim()) {
      Alert.alert('Ошибка', 'Введите название задачи');
      return;
    }

    const newTask = {
      id: uuid.v4(),
      title: newTaskTitle,
      type: newTaskType,
      status: 'pending',
      createdAt: new Date().toISOString(),
      factorsAtCreation: { ...factors },
      energyAtCreation: currentEnergy,
    };

    const updatedTasks = [...tasks, newTask];
    setTasks(updatedTasks);
    saveData(STORAGE_KEYS.TASKS, updatedTasks);
    setNewTaskTitle('');
  };

  // Завершение задачи
  const completeTask = (task) => {
    const startTime = new Date(task.createdAt);
    const endTime = new Date();
    const durationMinutes = Math.round((endTime - startTime) / 60000);
    const weekday = getCurrentWeekday();

    const expectedEnergy = task.energyAtCreation;
    
    let performance = 0;
    if (task.type === TASK_TYPES.HARD) {
      performance = durationMinutes < 30 ? 1.5 : (durationMinutes > 60 ? 0.5 : 1);
    } else {
      performance = durationMinutes < 15 ? 1.5 : (durationMinutes > 30 ? 0.5 : 1);
    }

    // Обучение весов
    const newWeights = { ...factorWeights };
    ENERGY_FACTORS.forEach(factor => {
      const factorValue = task.factorsAtCreation[factor.id] || 5;
      const error = performance - expectedEnergy;
      
      if (Math.abs(error) > 0.2) {
        const learningRate = 0.05;
        // Нормализуем фактор для обучения
        const normalizedFactor = (factorValue - 5) / 5;
        const adjustment = learningRate * error * normalizedFactor;
        newWeights[factor.id] = Math.max(0.01, Math.min(0.5, (newWeights[factor.id] || factor.baseWeight) + adjustment));
      }
    });

    setFactorWeights(newWeights);
    saveData(STORAGE_KEYS.FACTOR_WEIGHTS, newWeights);

    // Обновляем карту энергии
    const currentEnergyValue = calculateCurrentEnergy();
    setEnergyMap(prev => {
      const newMap = { ...prev };
      const oldValue = newMap[weekday] || 1;
      newMap[weekday] = oldValue * 0.7 + currentEnergyValue * 0.3;
      saveData(STORAGE_KEYS.ENERGY_MAP, newMap);
      return newMap;
    });

    // Удаляем задачу и добавляем в историю
    const updatedTasks = tasks.filter(t => t.id !== task.id);
    setTasks(updatedTasks);
    saveData(STORAGE_KEYS.TASKS, updatedTasks);

    const historyItem = {
      ...task,
      completedAt: endTime.toISOString(),
      durationMinutes,
      weekday,
      factorsAtCompletion: { ...factors },
      energyAtCompletion: currentEnergy,
    };
    const updatedHistory = [...taskHistory, historyItem];
    setTaskHistory(updatedHistory);
    saveData(STORAGE_KEYS.TASK_HISTORY, updatedHistory);

    Alert.alert(
      '🎉 Задача выполнена!',
      `Время: ${durationMinutes} мин\nЭнергия: ${currentEnergy}\nБаллы факторов учтены!`
    );
  };

  const getRecommendation = () => {
    const maxEnergyDay = Object.keys(energyMap).reduce((a, b) => energyMap[a] > energyMap[b] ? a : b);
    const minEnergyDay = Object.keys(energyMap).reduce((a, b) => energyMap[a] < energyMap[b] ? a : b);
    
    const weakFactors = ENERGY_FACTORS
      .filter(f => (factors[f.id] || 5) < 4)
      .map(f => f.label)
      .slice(0, 3);

    return {
      hardDay: maxEnergyDay,
      easyDay: minEnergyDay,
      weakPoints: weakFactors,
    };
  };

  const getAverageFactorScore = () => {
    const sum = Object.values(factors).reduce((acc, val) => acc + val, 0);
    return (sum / ENERGY_FACTORS.length).toFixed(1);
  };

  const recommendation = getRecommendation();
  const today = getCurrentWeekday();
  const avgScore = getAverageFactorScore();

  if (loading) {
    return (
      <LinearGradient colors={['#0f0f1f', '#1a1a2e']} style={styles.loadingContainer}>
        <MaterialCommunityIcons name="brain" size={64} color="#7c4dff" />
        <Text style={styles.loadingText}>Анализируем твой хронотип...</Text>
      </LinearGradient>
    );
  }

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#0f0f1f" />
      <LinearGradient colors={['#0f0f1f', '#1a1a2e']} style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Хедер */}
            <View style={styles.header}>
              <View>
                <Text style={styles.greeting}>🧬 Биохакинг</Text>
                <Text style={styles.date}>{new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
              </View>
              <TouchableOpacity 
                onPress={() => setShowFactors(true)}
                style={styles.factorButtonMain}
              >
                <MaterialCommunityIcons name="heart-pulse" size={24} color="#7c4dff" />
                <View style={styles.energyIndicator}>
                  <Text style={styles.energyIndicatorText}>{avgScore}</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Энергия сегодня */}
            <GradientCard colors={['#2a1f4a', '#1f1a3a']} style={styles.todayCard}>
              <View style={styles.todayHeader}>
                <Text style={styles.todayTitle}>Текущая энергия</Text>
                <MaterialCommunityIcons name="flash" size={24} color="#ffd700" />
              </View>
              
              <View style={styles.todayEnergyContainer}>
                <Text style={[styles.todayEnergyValue, { 
                  color: currentEnergy >= 1.5 ? '#4ade80' : 
                         currentEnergy >= 1 ? '#fbbf24' : '#f87171' 
                }]}>
                  {currentEnergy}
                </Text>
                <Text style={styles.todayEnergyLabel}>из 2.0</Text>
              </View>

              {/* Краткий обзор факторов */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.factorsPreview}>
                {ENERGY_FACTORS.map(factor => (
                  <TouchableOpacity 
                    key={factor.id} 
                    style={styles.factorPreviewItem}
                    onPress={() => setShowFactors(true)}
                  >
                    <MaterialCommunityIcons name={factor.icon} size={20} color={factor.color} />
                    <Text style={styles.factorPreviewScore}>{factors[factor.id]}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {recommendation.weakPoints.length > 0 && (
                <View style={styles.weakPointsContainer}>
                  <MaterialCommunityIcons name="alert" size={16} color="#f87171" />
                  <Text style={styles.weakPointsText}>
                    Низкие баллы: {recommendation.weakPoints.join(', ')}
                  </Text>
                </View>
              )}
            </GradientCard>

            {/* Карта энергии */}
            <GradientCard style={styles.energyCard}>
              <Text style={styles.cardTitle}>📊 Карта энергии на неделю</Text>
              <View style={styles.energyGrid}>
                {WEEKDAYS.map((day, index) => {
                  const value = energyMap[day] || 1;
                  const height = Math.min(80, 40 * value);
                  return (
                    <View key={day} style={styles.energyColumn}>
                      <View style={[styles.energyBarContainer, { height: 80 }]}>
                        <View 
                          style={[
                            styles.energyBar, 
                            { 
                              height, 
                              backgroundColor: value >= 1.5 ? '#4ade80' : 
                                             value >= 1 ? '#fbbf24' : '#f87171',
                              opacity: day === today ? 1 : 0.6
                            }
                          ]} 
                        />
                      </View>
                      <Text style={[styles.energyDay, day === today && styles.energyDayToday]}>
                        {day}
                      </Text>
                      <Text style={styles.energyValue}>{value.toFixed(1)}</Text>
                    </View>
                  );
                })}
              </View>
            </GradientCard>

            {/* Добавление задачи */}
            <GradientCard style={styles.addCard}>
              <Text style={styles.cardTitle}>➕ Новая задача</Text>
              <TextInput
                style={styles.input}
                placeholder="Например: Сделать презентацию"
                placeholderTextColor="rgba(255,255,255,0.5)"
                value={newTaskTitle}
                onChangeText={setNewTaskTitle}
              />
              
              <View style={styles.typeContainer}>
                <TouchableOpacity
                  style={[styles.typeButton, newTaskType === TASK_TYPES.HARD && styles.typeButtonActiveHard]}
                  onPress={() => setNewTaskType(TASK_TYPES.HARD)}
                >
                  <MaterialCommunityIcons 
                    name="lightning-bolt" 
                    size={20} 
                    color={newTaskType === TASK_TYPES.HARD ? '#fff' : '#ff6b6b'} 
                  />
                  <Text style={[styles.typeButtonText, newTaskType === TASK_TYPES.HARD && styles.typeButtonTextActive]}>
                    {TASK_TYPES.HARD}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.typeButton, newTaskType === TASK_TYPES.EASY && styles.typeButtonActiveEasy]}
                  onPress={() => setNewTaskType(TASK_TYPES.EASY)}
                >
                  <MaterialCommunityIcons 
                    name="leaf" 
                    size={20} 
                    color={newTaskType === TASK_TYPES.EASY ? '#fff' : '#4ade80'} 
                  />
                  <Text style={[styles.typeButtonText, newTaskType === TASK_TYPES.EASY && styles.typeButtonTextActive]}>
                    {TASK_TYPES.EASY}
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.addButton} onPress={addTask}>
                <LinearGradient
                  colors={['#7c4dff', '#b47cff']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.addButtonGradient}
                >
                  <Text style={styles.addButtonText}>Добавить задачу</Text>
                  <MaterialCommunityIcons name="arrow-right" size={20} color="#fff" />
                </LinearGradient>
              </TouchableOpacity>

              <Text style={styles.energyNote}>
                ⚡ Текущая энергия: {currentEnergy} (средний балл: {avgScore}/10)
              </Text>
            </GradientCard>

            {/* Текущие задачи */}
            <View style={styles.tasksSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>📋 Текущие задачи</Text>
                <Text style={styles.taskCount}>{tasks.length}</Text>
              </View>

              {tasks.length === 0 ? (
                <GradientCard style={styles.emptyCard}>
                  <MaterialCommunityIcons name="clipboard-text-outline" size={48} color="rgba(255,255,255,0.3)" />
                  <Text style={styles.emptyText}>Нет активных задач</Text>
                  <Text style={styles.emptySubtext}>Добавьте новую задачу выше</Text>
                </GradientCard>
              ) : (
                tasks.map(task => (
                  <GradientCard key={task.id} style={styles.taskCard}>
                    <View style={styles.taskContent}>
                      <View style={styles.taskMain}>
                        <View style={styles.taskHeader}>
                          <Text style={styles.taskTitle}>{task.title}</Text>
                          <View style={[styles.taskTypeBadge, { 
                            backgroundColor: task.type === TASK_TYPES.HARD ? 'rgba(255,107,107,0.2)' : 'rgba(74,222,128,0.2)'
                          }]}>
                            <MaterialCommunityIcons 
                              name={task.type === TASK_TYPES.HARD ? 'lightning-bolt' : 'leaf'} 
                              size={12} 
                              color={task.type === TASK_TYPES.HARD ? '#ff6b6b' : '#4ade80'} 
                            />
                            <Text style={[styles.taskTypeText, { 
                              color: task.type === TASK_TYPES.HARD ? '#ff6b6b' : '#4ade80'
                            }]}>
                              {task.type}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.taskMeta}>
                          <Text style={styles.taskTime}>
                            {new Date(task.createdAt).toLocaleTimeString().slice(0,5)}
                          </Text>
                          <Text style={styles.taskEnergy}>
                            ⚡ {task.energyAtCreation}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity 
                        style={styles.completeButton}
                        onPress={() => completeTask(task)}
                      >
                        <MaterialCommunityIcons name="check-circle" size={32} color="#4ade80" />
                      </TouchableOpacity>
                    </View>
                  </GradientCard>
                ))
              )}
            </View>

            {/* Статистика */}
            {taskHistory.length > 0 && (
              <GradientCard style={styles.statsCard}>
                <Text style={styles.cardTitle}>📈 Прогресс за неделю</Text>
                <View style={styles.statsGrid}>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{taskHistory.length}</Text>
                    <Text style={styles.statLabel}>Выполнено</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>
                      {Math.round(taskHistory.reduce((acc, t) => acc + t.durationMinutes, 0) / taskHistory.length)}
                    </Text>
                    <Text style={styles.statLabel}>Ср. время</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>
                      {(taskHistory.reduce((acc, t) => acc + (t.energyAtCompletion || 1), 0) / taskHistory.length).toFixed(1)}
                    </Text>
                    <Text style={styles.statLabel}>Ср. энергия</Text>
                  </View>
                </View>
              </GradientCard>
            )}
          </ScrollView>
        </SafeAreaView>

        {/* Модальное окно факторов энергии */}
        <Modal
          visible={showFactors}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowFactors(false)}
        >
          <View style={styles.modalOverlay}>
            <GradientCard colors={['#2a2a4a', '#1a1a2e']} style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>🧬 Факторы энергии</Text>
                <TouchableOpacity onPress={() => setShowFactors(false)}>
                  <MaterialCommunityIcons name="close" size={24} color="#fff" />
                </TouchableOpacity>
              </View>

              <Text style={styles.modalSubtitle}>
                Оцените каждый фактор от 0 до 10 баллов
              </Text>

              <ScrollView showsVerticalScrollIndicator={false}>
                {ENERGY_FACTORS.map(factor => (
                  <FactorSlider
                    key={factor.id}
                    factor={factor}
                    value={factors[factor.id] || 5}
                    onValueChange={(value) => updateFactor(factor.id, value)}
                  />
                ))}

                <Text style={styles.factorsNote}>
                  Система анализирует, как каждый фактор влияет именно на вашу продуктивность
                </Text>
              </ScrollView>
            </GradientCard>
          </View>
        </Modal>
      </LinearGradient>
    </>
  );
}

// ==================== СТИЛИ ====================
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: 18,
    marginTop: 16,
    opacity: 0.8,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  greeting: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  date: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    marginTop: 4,
    textTransform: 'capitalize',
  },
  factorButtonMain: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(124,77,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#7c4dff',
  },
  energyIndicator: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#7c4dff',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  energyIndicatorText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  gradientCard: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  todayCard: {
    marginBottom: 20,
  },
  todayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  todayTitle: {
    color: '#fff',
    fontSize: 16,
    opacity: 0.8,
  },
  todayEnergyContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 20,
  },
  todayEnergyValue: {
    fontSize: 56,
    fontWeight: 'bold',
  },
  todayEnergyLabel: {
    color: '#fff',
    fontSize: 16,
    opacity: 0.5,
    marginLeft: 8,
  },
  factorsPreview: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  factorPreviewItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    gap: 6,
  },
  factorPreviewScore: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  weakPointsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: 'rgba(248,113,113,0.1)',
    borderRadius: 12,
  },
  weakPointsText: {
    color: '#f87171',
    fontSize: 13,
    flex: 1,
  },
  cardTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 20,
  },
  energyCard: {
    marginBottom: 20,
  },
  energyGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  energyColumn: {
    alignItems: 'center',
    width: (width - 80) / 7,
  },
  energyBarContainer: {
    width: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 4,
    marginBottom: 8,
    justifyContent: 'flex-end',
  },
  energyBar: {
    width: 8,
    borderRadius: 4,
  },
  energyDay: {
    color: '#fff',
    fontSize: 12,
    opacity: 0.6,
    marginBottom: 2,
  },
  energyDayToday: {
    opacity: 1,
    fontWeight: 'bold',
    color: '#7c4dff',
  },
  energyValue: {
    color: '#fff',
    fontSize: 10,
    opacity: 0.5,
  },
  addCard: {
    marginBottom: 20,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 16,
    color: '#fff',
    fontSize: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  typeContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  typeButtonActiveHard: {
    backgroundColor: 'rgba(255,107,107,0.2)',
    borderColor: '#ff6b6b',
  },
  typeButtonActiveEasy: {
    backgroundColor: 'rgba(74,222,128,0.2)',
    borderColor: '#4ade80',
  },
  typeButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.7,
  },
  typeButtonTextActive: {
    opacity: 1,
    fontWeight: '600',
  },
  addButton: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  addButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  energyNote: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginTop: 12,
    textAlign: 'center',
  },
  tasksSection: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  taskCount: {
    color: '#fff',
    fontSize: 16,
    opacity: 0.6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  emptyCard: {
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
    marginTop: 12,
  },
  emptySubtext: {
    color: '#fff',
    fontSize: 14,
    opacity: 0.5,
    marginTop: 4,
  },
  taskCard: {
    marginBottom: 12,
    padding: 0,
    overflow: 'hidden',
  },
  taskContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  taskMain: {
    flex: 1,
    marginRight: 12,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  taskTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
  },
  taskTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  taskTypeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  taskMeta: {
    flexDirection: 'row',
    gap: 12,
  },
  taskTime: {
    color: '#fff',
    fontSize: 12,
    opacity: 0.5,
  },
  taskEnergy: {
    color: '#7c4dff',
    fontSize: 12,
    fontWeight: '600',
  },
  completeButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(74,222,128,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsCard: {
    marginBottom: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    color: '#7c4dff',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    color: '#fff',
    fontSize: 12,
    opacity: 0.6,
  },
  // Модальное окно
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    marginBottom: 0,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
  },
  modalSubtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    marginBottom: 20,
  },
  factorItem: {
    marginBottom: 28,
  },
  factorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  factorTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  factorLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  factorDescription: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
  },
  factorScoreBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  factorScoreText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  factorBarContainer: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
    marginBottom: 16,
    overflow: 'hidden',
  },
  factorBar: {
    height: 6,
    borderRadius: 3,
  },
  factorScoreControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  factorScoreButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  factorScoreButtonActive: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  factorScoreButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  factorUnit: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    textAlign: 'right',
  },
  factorsNote: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 30,
    fontStyle: 'italic',
  },
});