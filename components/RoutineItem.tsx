import React, { useState } from "react";
import { View, TouchableOpacity, Image } from "react-native";
import { Text } from "@/components/ui/text";
import { Card } from "./ui/card";
import { HStack } from "./ui/hstack";
import { VStack } from "./ui/vstack";
import { Switch } from "./ui/switch";
import RoutineTimePicker from "./RoutineTimePicker";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Routine } from "@/store/useRoutineStore";
import { BlockedAppInfo } from "@/services/AppBlockerService";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface RoutineItemProps {
  routine: Routine;
  blockedApps: BlockedAppInfo[];
  onToggle: (id: string) => void;
  onUpdate: (routine: Routine) => void;
  onDelete: (id: string) => void;
}

export default function RoutineItem({
  routine,
  blockedApps,
  onToggle,
  onUpdate,
  onDelete,
}: RoutineItemProps) {
  const [expanded, setExpanded] = useState(false);

  const daysOfWeek = routine.daysOfWeek || [];
  const startTime = routine.startTime || "09:00";
  const endTime = routine.endTime || "17:00";

  const toggleDay = (dayIndex: number) => {
    const newDays =
      daysOfWeek.includes(dayIndex) ?
        daysOfWeek.filter((d) => d !== dayIndex)
      : [...daysOfWeek, dayIndex].sort((a, b) => a - b);
    onUpdate({ ...routine, daysOfWeek: newDays });
  };

  const blockedAppCount = blockedApps.length;

  return (
    <Card
      className={`bg-[#1E1E1E] w-full rounded-2xl border ${
        routine.enabled ? "border-[#F20F0C]/40" : "border-white/10"
      }`}>
      <TouchableOpacity
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.7}>
        <HStack className='justify-between items-center p-4'>
          <VStack className='flex-1'>
            <Text className='text-white font-ndot text-lg'>{routine.name}</Text>
            <Text className='text-white/50 font-ndot text-sm mt-1'>
              {startTime} - {endTime}
            </Text>
          </VStack>
          <HStack className='items-center gap-3'>
            <Switch
              value={routine.enabled}
              onValueChange={() => onToggle(routine.id)}
              trackColor={{ false: "#3e3e3e", true: "#F20F0C" }}
              thumbColor={routine.enabled ? "#fff" : "#888"}
            />
            <FontAwesome
              name={expanded ? "chevron-up" : "chevron-down"}
              size={14}
              color='#888'
            />
          </HStack>
        </HStack>
      </TouchableOpacity>

      {expanded && (
        <VStack className='px-4 pb-4 gap-4'>
          <VStack className='gap-2'>
            <Text className='text-white/60 font-ndot text-sm'>Active Days</Text>
            <HStack className='gap-2 flex-wrap'>
              {DAYS.map((day, index) => (
                <TouchableOpacity
                  key={day}
                  onPress={() => toggleDay(index)}
                  className={`px-3 py-2 rounded-lg ${
                    daysOfWeek.includes(index) ? "bg-[#F20F0C]" : "bg-white/10"
                  }`}>
                  <Text
                    className={`font-ndot text-xs ${
                      daysOfWeek.includes(index) ? "text-white" : (
                        "text-white/50"
                      )
                    }`}>
                    {day}
                  </Text>
                </TouchableOpacity>
              ))}
            </HStack>
          </VStack>

          <VStack className='gap-2'>
            <Text className='text-white/60 font-ndot text-sm'>Time Range</Text>
            <HStack className='gap-4 items-center'>
              <RoutineTimePicker
                value={startTime}
                onValueChange={(time) =>
                  onUpdate({ ...routine, startTime: time })
                }
                label='Start'
              />
              <Text className='text-white/50 font-ndot'>to</Text>
              <RoutineTimePicker
                value={endTime}
                onValueChange={(time) =>
                  onUpdate({ ...routine, endTime: time })
                }
                label='End'
              />
            </HStack>
          </VStack>

          <VStack className='gap-2'>
            <Text className='text-white/60 font-ndot text-sm'>
              Apps Blocked During This Routine
            </Text>
            {blockedAppCount > 0 ?
              <HStack className='flex-wrap gap-2'>
                {blockedApps.slice(0, 5).map((app) => (
                  <View
                    key={app.packageName}
                    className='bg-white/5 px-2 py-1 rounded-lg flex-row items-center gap-2'>
                    {app.icon && (
                      <Image
                        source={{ uri: `data:image/png;base64,${app.icon}` }}
                        className='w-4 h-4 rounded'
                      />
                    )}
                    <Text
                      className='text-white/70 font-ndot text-xs'
                      numberOfLines={1}>
                      {app.label}
                    </Text>
                  </View>
                ))}
                {blockedAppCount > 5 && (
                  <View className='bg-white/5 px-2 py-1 rounded-lg'>
                    <Text className='text-white/50 font-ndot text-xs'>
                      +{blockedAppCount - 5} more
                    </Text>
                  </View>
                )}
              </HStack>
            : <Text className='text-white/40 font-ndot text-xs'>
                No apps blocked. Go to Apps tab to select apps to block.
              </Text>
            }
          </VStack>

          <TouchableOpacity
            onPress={() => onDelete(routine.id)}
            className='bg-red-500/20 py-2 rounded-xl mt-2'>
            <Text className='text-red-400 font-ndot text-center text-sm'>
              Delete Routine
            </Text>
          </TouchableOpacity>
        </VStack>
      )}
    </Card>
  );
}
