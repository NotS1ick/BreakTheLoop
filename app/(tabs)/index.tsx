import { useRouter } from "expo-router";
import { useEffect, useState, useMemo } from "react";
import { View, ActivityIndicator, ScrollView, Dimensions } from "react-native";
import { Text } from "@/components/ui/text";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { VStack } from "@/components/ui/vstack";
import React from "react";
import { Pressable } from "@/components/ui/pressable";
import { FirebaseAuthService } from "../../services/FirebaseAuthService";
import AppBlockerService, {
  AppUsageStats,
} from "../../services/AppBlockerService";
import { useAppBlockerStore } from "../../store/useAppBlockerStore";
import { useCalendarStore } from "../../store/useCalendarStore";
import { useAuthStore } from "../../store/useAuthStore";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import Svg, {
  Circle,
  Rect,
  Defs,
  LinearGradient,
  Stop,
  Text as SvgText,
} from "react-native-svg";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const WeeklyBarChart = ({
  data,
}: {
  data: { day: string; hours: number }[];
}) => {
  const maxValue = Math.max(...data.map((d) => d.hours), 1);
  const chartWidth = SCREEN_WIDTH - 80;
  const barWidth = (chartWidth - 60) / 7;
  const chartHeight = 140;

  return (
    <View className="bg-white/5 rounded-3xl p-5 border border-white/10">
      <Text className="text-white/60 text-sm mb-4 font-ndot">
        Weekly Screen Time
      </Text>
      <Svg width={chartWidth} height={chartHeight + 30}>
        <Defs>
          <LinearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#8B5CF6" />
            <Stop offset="100%" stopColor="#6366F1" />
          </LinearGradient>
        </Defs>
        {data.map((item, index) => {
          const barHeight = (item.hours / maxValue) * chartHeight;
          const x = index * (barWidth + 8) + 4;
          const y = chartHeight - barHeight;

          return (
            <React.Fragment key={item.day}>
              <Rect
                x={x}
                y={y}
                width={barWidth - 4}
                height={barHeight}
                rx={6}
                fill="url(#barGradient)"
                opacity={0.9}
              />
              <SvgText
                x={x + (barWidth - 4) / 2}
                y={chartHeight + 18}
                fontSize="11"
                fill="#888"
                textAnchor="middle"
                fontFamily="Ndot"
              >
                {item.day}
              </SvgText>
              {item.hours > 0 && (
                <SvgText
                  x={x + (barWidth - 4) / 2}
                  y={y - 8}
                  fontSize="10"
                  fill="#8B5CF6"
                  textAnchor="middle"
                  fontWeight="600"
                  fontFamily="Ndot"
                >
                  {item.hours.toFixed(1)}h
                </SvgText>
              )}
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
};

const CircularProgress = ({
  progress,
  size = 160,
  strokeWidth = 12,
  label,
  value,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  value: string;
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset =
    circumference - (Math.min(progress, 100) / 100) * circumference;

  return (
    <View className="items-center justify-center">
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="progressGradient" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#EC4899" />
            <Stop offset="50%" stopColor="#8B5CF6" />
            <Stop offset="100%" stopColor="#6366F1" />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#progressGradient)"
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View className="absolute items-center">
        <Text className="text-white text-2xl font-ndot">{value}</Text>
        <Text className="text-white/50 text-xs font-ndot">{label}</Text>
      </View>
    </View>
  );
};

const StatCard = ({
  icon,
  value,
  label,
  gradient,
}: {
  icon: string;
  value: string | number;
  label: string;
  gradient: string[];
}) => (
  <View className="flex-1 bg-white/5 rounded-2xl p-4 border border-white/10">
    <View
      className="w-10 h-10 rounded-xl items-center justify-center mb-3"
      style={{ backgroundColor: gradient[0] + "20" }}
    >
      <FontAwesome name={icon as any} size={18} color={gradient[0]} />
    </View>
    <Text className="text-white text-2xl font-ndot">{value}</Text>
    <Text className="text-white/50 text-xs mt-1 font-ndot">{label}</Text>
  </View>
);

const TopAppItem = ({
  rank,
  name,
  usage,
  maxUsage,
}: {
  rank: number;
  name: string;
  usage: number;
  maxUsage: number;
}) => {
  const percentage = maxUsage > 0 ? (usage / maxUsage) * 100 : 0;
  const formattedTime = AppBlockerService.formatTime(usage);

  return (
    <View className="mb-3">
      <HStack className="justify-between items-center mb-2">
        <HStack className="items-center gap-3">
          <View className="w-6 h-6 rounded-full bg-white/10 items-center justify-center">
            <Text className="text-white/60 text-xs font-ndot">{rank}</Text>
          </View>
          <Text className="text-white text-sm font-ndot" numberOfLines={1}>
            {name}
          </Text>
        </HStack>
        <Text className="text-white/60 text-xs font-ndot">{formattedTime}</Text>
      </HStack>
      <View className="h-2 bg-white/10 rounded-full overflow-hidden">
        <View
          className="h-full rounded-full"
          style={{
            width: `${percentage}%`,
            backgroundColor:
              rank === 1 ? "#EC4899" : rank === 2 ? "#8B5CF6" : "#6366F1",
          }}
        />
      </View>
    </View>
  );
};

export default function Home() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [todayUsage, setTodayUsage] = useState<AppUsageStats[]>([]);
  const [weeklyData, setWeeklyData] = useState<
    { day: string; hours: number }[]
  >([]);

  const { apps, screenTimeGoalHours } = useAppBlockerStore();
  const { events } = useCalendarStore();
  const { userData } = useAuthStore();

  const firstName = useMemo(() => {
    if (userData?.name) {
      return userData.name.split(" ")[0];
    }
    return "User";
  }, [userData?.name]);

  const todayTotalMs = useMemo(() => {
    return todayUsage.reduce((sum, app) => sum + app.totalTimeInForeground, 0);
  }, [todayUsage]);

  const todayTotalHours = (todayTotalMs / (1000 * 60 * 60)).toFixed(1);

  const todayEventsCount = useMemo(() => {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    return events.filter(
      (e) =>
        e.start.dateTime?.startsWith(todayStr) || e.start.date === todayStr,
    ).length;
  }, [events]);

  const blockedAppsCount = apps.filter(
    (a) => a.isBlocked || a.isBlockedDuringEvent,
  ).length;

  const topApps = useMemo(() => {
    const uniqueUsage = todayUsage.filter(
      (app, index, self) =>
        index === self.findIndex((a) => a.packageName === app.packageName),
    );
    return [...uniqueUsage]
      .sort((a, b) => b.totalTimeInForeground - a.totalTimeInForeground)
      .slice(0, 5);
  }, [todayUsage]);

  const maxAppUsage = topApps.length > 0 ? topApps[0].totalTimeInForeground : 0;

  useEffect(() => {
    checkAuthStatus();
    loadUsageData();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const signedIn = await FirebaseAuthService.isSignedIn();
      if (signedIn) {
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error("Failed to check auth status:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadUsageData = async () => {
    try {
      const usage = await AppBlockerService.getTodayUsageStats();
      setTodayUsage(usage);

      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const today = new Date();
      const weekData: { day: string; hours: number }[] = [];

      for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dayStart = new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          0,
          0,
          0,
        );
        const dayEnd = new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          23,
          59,
          59,
        );

        try {
          const dayUsage = await AppBlockerService.getAppUsageStats(
            dayStart.getTime(),
            dayEnd.getTime(),
          );
          const totalMs = dayUsage.reduce(
            (sum, app) => sum + app.totalTimeInForeground,
            0,
          );
          const hours = totalMs / (1000 * 60 * 60);
          weekData.push({ day: days[date.getDay()], hours });
        } catch {
          weekData.push({ day: days[date.getDay()], hours: 0 });
        }
      }

      setWeeklyData(weekData);
    } catch (error) {
      console.error("Failed to load usage data:", error);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-[#0a0a0a]">
        <ActivityIndicator size="large" color="#8B5CF6" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const screenTimeProgress =
    (parseFloat(todayTotalHours) / screenTimeGoalHours) * 100;

  return (
    <ScrollView
      className="flex-1 bg-[#0a0a0a]"
      contentContainerStyle={{ paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
    >
      <View className="px-6 pt-16">
        <HStack className="justify-between items-center mb-8">
          <VStack>
            <Text className="text-white/60 text-sm font-ndot">
              Welcome back
            </Text>
            <Heading className="text-white text-2xl font-ndot">
              {firstName}
            </Heading>
          </VStack>
          <Pressable
            onPress={() => router.push("/settings")}
            className="w-11 h-11 rounded-full bg-white/5 items-center justify-center border border-white/10"
          >
            <FontAwesome name="gear" size={18} color="#fff" />
          </Pressable>
        </HStack>

        <View className="bg-white/5 rounded-3xl p-6 mb-5 border border-white/10 items-center">
          <Text className="text-white/60 text-sm mb-4 font-ndot">
            Today's Screen Time
          </Text>
          <CircularProgress
            progress={screenTimeProgress}
            value={`${todayTotalHours}h`}
            label={`of ${screenTimeGoalHours}h goal`}
            size={180}
            strokeWidth={14}
          />
        </View>

        <HStack className="gap-4 mb-5">
          <StatCard
            icon="ban"
            value={blockedAppsCount}
            label="Apps Blocked"
            gradient={["#EC4899", "#DB2777"]}
          />
          <StatCard
            icon="calendar"
            value={todayEventsCount}
            label="Events Today"
            gradient={["#8B5CF6", "#7C3AED"]}
          />
        </HStack>

        <View className="mb-5">
          <WeeklyBarChart data={weeklyData} />
        </View>

        <View className="bg-white/5 rounded-3xl p-5 border border-white/10">
          <Text className="text-white/60 text-sm mb-4 font-ndot">
            Most Used Apps Today
          </Text>
          {topApps.length > 0 ? (
            topApps.map((app, index) => (
              <TopAppItem
                key={app.packageName}
                rank={index + 1}
                name={app.label}
                usage={app.totalTimeInForeground}
                maxUsage={maxAppUsage}
              />
            ))
          ) : (
            <Text className="text-white/40 text-sm text-center py-4 font-ndot">
              No usage data available
            </Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
