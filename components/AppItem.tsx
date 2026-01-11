import React, { useState, useEffect, useCallback } from "react";
import { View, TouchableOpacity, Image } from "react-native";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { BlockedAppInfo } from "@/services/AppBlockerService";

interface AppItemProps {
  app: BlockedAppInfo;
  onToggle: (app: BlockedAppInfo) => void;
  onToggleDuringEvent: (app: BlockedAppInfo) => void;
  onSelect?: (app: BlockedAppInfo) => void;
  isSelected?: boolean;
}

const getAvatarColor = (name: string) => {
  const colors = [
    "#EF4444",
    "#F97316",
    "#F59E0B",
    "#10B981",
    "#3B82F6",
    "#6366F1",
    "#8B5CF6",
    "#EC4899",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

const AppItem = React.memo(
  function AppItem({
    app,
    onToggle,
    onToggleDuringEvent,
    onSelect,
    isSelected,
  }: AppItemProps) {
    const [localIsBlocked, setLocalIsBlocked] = useState(app.isBlocked);
    const [localIsBlockedDuringEvent, setLocalIsBlockedDuringEvent] = useState(
      app.isBlockedDuringEvent
    );
    const [isTogglingMain, setIsTogglingMain] = useState(false);
    const [isTogglingEvent, setIsTogglingEvent] = useState(false);

    useEffect(() => {
      if (!isTogglingMain) {
        setLocalIsBlocked(app.isBlocked);
      }
    }, [app.isBlocked, isTogglingMain]);

    useEffect(() => {
      if (!isTogglingEvent) {
        setLocalIsBlockedDuringEvent(app.isBlockedDuringEvent);
      }
    }, [app.isBlockedDuringEvent, isTogglingEvent]);

    const handleToggleMain = useCallback(() => {
      if (isTogglingMain) return;
      setIsTogglingMain(true);
      setLocalIsBlocked((prev) => !prev);
      onToggle(app);
      setTimeout(() => setIsTogglingMain(false), 1000);
    }, [app, onToggle, isTogglingMain]);

    const handleToggleEvent = useCallback(() => {
      if (isTogglingEvent) return;
      setIsTogglingEvent(true);
      setLocalIsBlockedDuringEvent((prev) => !prev);
      onToggleDuringEvent(app);
      setTimeout(() => setIsTogglingEvent(false), 1000);
    }, [app, onToggleDuringEvent, isTogglingEvent]);

    const handleSelect = useCallback(() => {
      onSelect && onSelect(app);
    }, [app, onSelect]);

    return (
      <TouchableOpacity onPress={handleSelect} activeOpacity={0.9}>
        <Card
          size='md'
          variant='elevated'
          className={`m-3 relative bg-[#2c2c2c] ${
            isSelected ? "border border-[#F20F0C]" : ""
          }`}>
          <View className='flex-row items-start mb-2'>
            {app.icon ? (
              <Image
                source={{ uri: `data:image/png;base64,${app.icon}` }}
                className='w-10 h-10 rounded-full mr-3'
                resizeMode='cover'
              />
            ) : (
              <View
                className='w-10 h-10 rounded-full items-center justify-center mr-3'
                style={{ backgroundColor: getAvatarColor(app.label) }}>
                <Text className='text-white font-[Ndot] text-lg'>
                  {app.label.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            <View className='flex-1 pr-12'>
              <Heading size='md' className='mb-1 text-white font-[Ndot] '>
                {app.label}
              </Heading>
            </View>
          </View>

          <Switch
            className='absolute top-[10px] right-[5px]'
            size='md'
            isDisabled={isTogglingMain}
            value={localIsBlocked}
            onValueChange={handleToggleMain}
            trackColor={{ false: "#161616", true: "#F20F0C" }}
            thumbColor='#fafafa'
          />

          {isSelected && (
            <View className='mt-2 pt-3 border-t border-gray-700'>
              <Text className='text-gray-400 text-xs mb-3 font-[Ndot]'>
                Configure blocking behavior for this app.
              </Text>

              <View className='flex-row items-center justify-between bg-[#1A1A1A] p-2 rounded-lg'>
                <Text className='text-white text-sm font-ndot'>
                  Block during event
                </Text>
                <Switch
                  size='sm'
                  isDisabled={isTogglingEvent}
                  value={localIsBlockedDuringEvent}
                  onValueChange={handleToggleEvent}
                  trackColor={{ false: "#161616", true: "#F20F0C" }}
                  thumbColor='#fafafa'
                />
              </View>
            </View>
          )}
        </Card>
      </TouchableOpacity>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.app.packageName === nextProps.app.packageName &&
      prevProps.app.isBlocked === nextProps.app.isBlocked &&
      prevProps.app.isBlockedDuringEvent ===
        nextProps.app.isBlockedDuringEvent &&
      prevProps.app.label === nextProps.app.label &&
      prevProps.app.icon === nextProps.app.icon &&
      prevProps.isSelected === nextProps.isSelected
    );
  }
);

export default AppItem;
