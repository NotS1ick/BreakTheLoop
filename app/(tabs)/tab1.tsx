import { Divider } from "@/components/ui/divider";
import {
  useToast,
  Toast,
  ToastTitle,
  ToastDescription,
} from "@/components/ui/toast";
import { View, ScrollView, DeviceEventEmitter } from "react-native";
import {
  Calendar,
  toDateId,
  CalendarTheme,
  useCalendar,
} from "@marceloterreiro/flash-calendar";
import { useFocusEffect } from "@react-navigation/native";
import {
  useState,
  useMemo,
  useCallback,
  useEffect,
  startTransition,
} from "react";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { Pressable } from "react-native";
import CalendarItem from "@/components/CalendarItem";

import { useCalendarStore } from "@/store/useCalendarStore";

const GOOGLE_CALENDAR_COLORS: Record<string, string> = {
  "1": "#7986cb", // Lavender
  "2": "#33b679", // Sage
  "3": "#8e24aa", // Grape
  "4": "#e67c73", // Flamingo
  "5": "#f6c026", // Banana
  "6": "#f5511d", // Tangerine
  "7": "#039be5", // Peacock
  "8": "#616161", // Graphite
  "9": "#3f51b5", // Blueberry
  "10": "#0b8043", // Basil
  "11": "#d50000", // Tomato
};

const darkTheme: CalendarTheme = {
  rowMonth: {
    container: {
      display: "none",
    },
  },
  itemWeekName: { content: { color: "white", fontFamily: "Ndot" } },
  itemDay: {
    idle: ({ isPressed, isWeekend }) => ({
      container: {
        backgroundColor: "transparent",
      },
      content: {
        color: "white",
        fontFamily: "Ndot",
      },
    }),
    today: ({ isPressed }) => ({
      container: {
        backgroundColor: "#2C2C2C",
        borderColor: "none",
      },
      content: {
        color: "white",
        fontFamily: "Ndot",
      },
    }),
    active: ({ isPressed }) => ({
      container: {
        backgroundColor: "#F20F0C",
      },
      content: {
        color: "white",
        fontFamily: "Ndot",
      },
    }),
  },
};

import React, { memo } from "react";

const DayItem = memo(({ day, events, onPress }: any) => (
  <Calendar.Item.Day.WithContainer
    dayHeight={32}
    daySpacing={8}
    metadata={day}
    onPress={onPress}
    theme={darkTheme.itemDay}>
    <View
      className={`items-center justify-center flex-1 w-full h-full ${
        day.isDifferentMonth ? "opacity-20" : ""
      }`}>
      <Text className='text-white font-[Ndot]'>{day.displayLabel}</Text>
      <View className='flex-row gap-[2px] mt-[2px] justify-center flex-wrap px-[2px]'>
        {events.slice(0, 4).map((event: any, index: number) => (
          <View
            key={index}
            className='w-[4px] h-[4px] rounded-full'
            style={{
              backgroundColor:
                GOOGLE_CALENDAR_COLORS[event.colorId] || "#039be5",
            }}
          />
        ))}
      </View>
    </View>
  </Calendar.Item.Day.WithContainer>
));

const EventList = memo(({ events }: { events: any[] }) => {
  if (events.length === 0) {
    return (
      <Text className='text-white opacity-50 text-center font-ndot'>
        No events for this day
      </Text>
    );
  }

  return (
    <>
      {events.map((event, index) => (
        <CalendarItem
          key={event.id || index}
          title={event.summary}
          description={event.description || ""}
          start={event._formatted.startTimeDisplay}
          end={event._formatted.endTimeDisplay}
          color={event._formatted.color}
        />
      ))}
    </>
  );
});

export default function Tab2() {
  const today = toDateId(new Date());
  const [selectedDate, setSelectedDate] = useState(today);
  const [currentMonthId, setCurrentMonthId] = useState(today);
  const events = useCalendarStore((state) => state.events);
  const loadEventsForYear = useCalendarStore(
    (state) => state.loadEventsForYear
  );

  useEffect(() => {
    const date = new Date(currentMonthId);
    const year = date.getFullYear();
    loadEventsForYear(year);

    const NativeCalendarSyncService =
      require("../../services/NativeCalendarSyncService").default;

    const handleSyncComplete = () => {
      useCalendarStore.getState().syncFromCache(year);
    };

    const jsSubscription = DeviceEventEmitter.addListener(
      "calendarSyncComplete",
      handleSyncComplete
    );

    const nativeUnsubscribe =
      NativeCalendarSyncService.addSyncCompleteListener(handleSyncComplete);

    return () => {
      jsSubscription.remove();
      nativeUnsubscribe();
    };
  }, [currentMonthId, loadEventsForYear]);

  useFocusEffect(
    useCallback(() => {
      const date = new Date(currentMonthId);
      const year = date.getFullYear();

      useCalendarStore.getState().syncFromCache(year);

      loadEventsForYear(year, true);
    }, [currentMonthId, loadEventsForYear])
  );

  const lastSyncStatus = useCalendarStore((state) => state.lastSyncStatus);
  const resetSyncStatus = useCalendarStore((state) => state.resetSyncStatus);

  const toast = useToast();

  useEffect(() => {
    if (
      lastSyncStatus &&
      (lastSyncStatus.includes("New") || lastSyncStatus.includes("Updated"))
    ) {
      toast.show({
        placement: "top",
        render: ({ id }: { id: string }) => {
          return (
            <Toast nativeID={"toast-" + id} action='info' variant='solid'>
              <Box>
                <ToastTitle className='font-ndot'>Calendar Updated</ToastTitle>
                <ToastDescription className='font-ndot'>
                  {lastSyncStatus}
                </ToastDescription>
              </Box>
            </Toast>
          );
        },
      });
    }
    if (lastSyncStatus) {
      resetSyncStatus();
    }
  }, [lastSyncStatus, resetSyncStatus, toast]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    events.forEach((event) => {
      let start: Date;
      let end: Date;
      let isAllDay = false;

      if (event.start.date) {
        isAllDay = true;
        const [y, m, d] = event.start.date.split("-").map(Number);
        const [ey, em, ed] = event.end.date.split("-").map(Number);
        start = new Date(y, m - 1, d);
        end = new Date(ey, em - 1, ed);
      } else {
        start = new Date(event.start.dateTime);
        end = new Date(event.end.dateTime);
      }

      const current = new Date(start);
      current.setHours(0, 0, 0, 0);

      const endLimit = new Date(end);
      endLimit.setHours(0, 0, 0, 0);

      while (isAllDay ? current < endLimit : current <= endLimit) {
        const id = toDateId(current);
        if (!map[id]) {
          map[id] = [];
        }
        if (!map[id].find((e) => e.id === event.id)) {
          map[id].push(event);
        }
        current.setDate(current.getDate() + 1);
      }
    });
    return map;
  }, [events]);

  const formattedEventsByDate = useMemo(() => {
    const formatted: Record<string, any[]> = {};

    Object.keys(eventsByDate).forEach((dateId) => {
      formatted[dateId] = eventsByDate[dateId].map((event) => {
        let startTimeDisplay = "";
        let endTimeDisplay = "";

        if (event.start.date) {
          const start = new Date(event.start.date);
          const end = new Date(event.end.date);

          const diffTime = end.getTime() - start.getTime();
          const diffDays = diffTime / (1000 * 60 * 60 * 24);

          if (diffDays > 1) {
            const displayEnd = new Date(end);
            displayEnd.setDate(displayEnd.getDate() - 1);

            const formatDate = (d: Date) =>
              d.toLocaleDateString([], {
                month: "short",
                day: "numeric",
              });

            startTimeDisplay = `${formatDate(start)} - ${formatDate(
              displayEnd
            )}`;
          } else {
            startTimeDisplay = "All Day";
          }
        } else {
          const start = new Date(event.start.dateTime);
          const end = new Date(event.end.dateTime);

          if (start.toDateString() !== end.toDateString()) {
            const format = (d: Date) =>
              d.toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              });
            startTimeDisplay = `${format(start)} - ${format(end)}`;
          } else {
            startTimeDisplay = start.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });
            endTimeDisplay = end.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });
          }
        }

        const color = GOOGLE_CALENDAR_COLORS[event.colorId] || "#039be5";

        return {
          ...event,
          _formatted: {
            startTimeDisplay,
            endTimeDisplay,
            color,
          },
        };
      });
    });

    return formatted;
  }, [eventsByDate]);

  const filteredEvents = useMemo(
    () => formattedEventsByDate[selectedDate] || [],
    [formattedEventsByDate, selectedDate]
  );

  const handlePrevMonth = useCallback(() => {
    const date = new Date(currentMonthId);
    date.setDate(1);
    date.setMonth(date.getMonth() - 1);
    const newId = toDateId(date);
    setCurrentMonthId(newId);
    setSelectedDate(newId);
  }, [currentMonthId]);

  const handleNextMonth = useCallback(() => {
    const date = new Date(currentMonthId);
    date.setDate(1);
    date.setMonth(date.getMonth() + 1);
    const newId = toDateId(date);
    setCurrentMonthId(newId);
    setSelectedDate(newId);
  }, [currentMonthId]);

  const currentMonthName = useMemo(
    () =>
      new Date(currentMonthId).toLocaleString("default", {
        month: "long",
        year: "numeric",
      }),
    [currentMonthId]
  );

  const handleDayPress = useCallback(
    (dateId: string) => {
      startTransition(() => {
        setSelectedDate(dateId);

        const pressedDate = new Date(dateId);
        const displayedMonth = new Date(currentMonthId);

        if (
          pressedDate.getMonth() !== displayedMonth.getMonth() ||
          pressedDate.getFullYear() !== displayedMonth.getFullYear()
        ) {
          const newMonth = new Date(
            pressedDate.getFullYear(),
            pressedDate.getMonth(),
            1
          );
          setCurrentMonthId(toDateId(newMonth));
        }
      });
    },
    [currentMonthId]
  );

  const calendarOptions = useMemo(
    () => ({
      calendarMonthId: currentMonthId,
      calendarFirstDayOfWeek: "monday" as const,
      calendarActiveDateRanges: [
        {
          startId: selectedDate,
          endId: selectedDate,
        },
      ],
    }),
    [currentMonthId, selectedDate]
  );

  const { weeksList, weekDaysList } = useCalendar(calendarOptions);

  return (
    <View className='flex flex-col py-[64px] px-[24px] bg-[#161616] h-full w-full gap-[24]'>
      <Box className='gap-[16px]'>
        <Box className='flex-row justify-between items-center px-4'>
          <Pressable
            onPress={handlePrevMonth}
            className='p-2 active:opacity-50'>
            <ChevronLeft color='white' size={24} />
          </Pressable>
          <Text className='text-white font-[Ndot] text-[20px] uppercase'>
            {currentMonthName}
          </Text>
          <Pressable
            onPress={handleNextMonth}
            className='p-2 active:opacity-50'>
            <ChevronRight color='white' size={24} />
          </Pressable>
        </Box>
        <Box className='h-[260px]'>
          <Calendar.VStack spacing={8}>
            <Calendar.Row.Week spacing={8}>
              {weekDaysList.map((weekDay, i) => (
                <Calendar.Item.WeekName
                  height={32}
                  key={i}
                  theme={darkTheme.itemWeekName}>
                  {weekDay}
                </Calendar.Item.WeekName>
              ))}
            </Calendar.Row.Week>
            {weeksList.map((week, i) => (
              <Calendar.Row.Week key={i} spacing={8}>
                {week.map((day) => (
                  <DayItem
                    key={day.id}
                    day={day}
                    events={eventsByDate[day.id] || []}
                    onPress={handleDayPress}
                  />
                ))}
              </Calendar.Row.Week>
            ))}
          </Calendar.VStack>
        </Box>
      </Box>
      <Divider className='opacity-70' />

      <Box className='flex-1 items-center gap-[24px]'>
        <Box className='items-center'>
          <Text className='text-white font-[Ndot] text-[20px]'>Schedule</Text>
          <Text className='text-white font-[Ndot] text-[11px] text-center opacity-70'>
            {selectedDate}
          </Text>
        </Box>

        <ScrollView className='flex w-full' contentContainerStyle={{ gap: 12 }}>
          <EventList events={filteredEvents} />
        </ScrollView>
      </Box>
    </View>
  );
}
