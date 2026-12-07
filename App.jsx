import React, { useEffect } from 'react';
import { BackHandler, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/context/AppContext';
import { AudioPlayerProvider, useAudioPlayer } from './src/context/AudioPlayerContext';
import { Header } from './src/components/Header';
import { TabBar } from './src/components/TabBar';
import { MiniPlayer } from './src/components/MiniPlayer';
import { FullPlayerModal } from './src/components/FullPlayerModal';
import { WelcomeSplashModal } from './src/components/WelcomeSplashModal';
import { LessonsScreen } from './src/screens/LessonsScreen';
import { KitabReaderScreen } from './src/screens/KitabReaderScreen';
import { AboutScreen } from './src/screens/AboutScreen';
import { COURSE } from './src/data/courseConfig';

const MainApp = () => {
  const { activeTab, setActiveTab, kitabVisited, theme } = useApp();
  const { isFullPlayerVisible, setIsFullPlayerVisible } = useAudioPlayer();
  const isDark = theme === 'dark';

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isFullPlayerVisible) {
        setIsFullPlayerVisible(false);
        return true;
      }
      if (activeTab !== 'lessons') {
        setActiveTab('lessons');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab, isFullPlayerVisible, setActiveTab, setIsFullPlayerVisible]);

  return (
    <SafeAreaView style={[styles.root, isDark && styles.rootDark]} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={isDark ? '#0F172A' : '#FFFFFF'}
        translucent={false}
      />
      <Header />
      <View style={styles.screenContainer}>
        <View style={[styles.tabPane, activeTab !== 'lessons' && styles.hiddenPane]}>
          <LessonsScreen />
        </View>
        {kitabVisited && (
          <View style={[styles.tabPane, activeTab !== 'kitab' && styles.hiddenPane]}>
            <KitabReaderScreen />
          </View>
        )}
        {activeTab === 'about' && (
          <View style={styles.tabPane}>
            <AboutScreen />
          </View>
        )}
      </View>
      <MiniPlayer />
      <TabBar />
      <FullPlayerModal />
      <WelcomeSplashModal palette={COURSE.palette} />
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <AudioPlayerProvider>
          <MainApp />
        </AudioPlayerProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  rootDark: {
    backgroundColor: '#0F172A',
  },
  screenContainer: {
    flex: 1,
  },
  tabPane: {
    flex: 1,
  },
  hiddenPane: {
    display: 'none',
  },
});
