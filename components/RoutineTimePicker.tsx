import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalFooter,
} from "@/components/ui/modal";
import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  Animated,
  TouchableOpacity,
  View,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";

const ITEM_HEIGHT = 60;
const CONTAINER_HEIGHT = 180;

interface WheelPickerProps {
  items: number[];
  onValueChange: (value: number) => void;
  initialValue?: number;
}

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<number>);

const WheelPicker = ({
  items,
  onValueChange,
  initialValue = 0,
}: WheelPickerProps) => {
  const initialIndex = items.indexOf(initialValue);
  const scrollY = useRef(
    new Animated.Value(initialIndex >= 0 ? initialIndex * ITEM_HEIGHT : 0),
  ).current;

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: ITEM_HEIGHT,
      offset: ITEM_HEIGHT * index,
      index,
    }),
    [],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: number; index: number }) => {
      const inputRange = [
        (index - 1) * ITEM_HEIGHT,
        index * ITEM_HEIGHT,
        (index + 1) * ITEM_HEIGHT,
      ];

      const opacity = scrollY.interpolate({
        inputRange,
        outputRange: [0.3, 1, 0.3],
        extrapolate: "clamp",
      });

      const scale = scrollY.interpolate({
        inputRange,
        outputRange: [0.8, 1.2, 0.8],
        extrapolate: "clamp",
      });

      return (
        <Animated.View
          style={{
            height: ITEM_HEIGHT,
            justifyContent: "center",
            alignItems: "center",
            opacity,
            transform: [{ scale }],
          }}>
          <Text
            style={{
              color: "white",
              fontFamily: "Ndot",
              fontSize: 24,
              textAlign: "center",
            }}>
            {item.toString().padStart(2, "0")}
          </Text>
        </Animated.View>
      );
    },
    [scrollY],
  );

  const handleScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const index = Math.round(y / ITEM_HEIGHT);
      if (index >= 0 && index < items.length) {
        onValueChange(items[index]);
      }
    },
    [items, onValueChange],
  );

  return (
    <View style={{ height: CONTAINER_HEIGHT, width: 60, overflow: "hidden" }}>
      <AnimatedFlatList
        data={items}
        keyExtractor={(item) => item.toString()}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        initialScrollIndex={initialIndex >= 0 ? initialIndex : 0}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate='fast'
        contentContainerStyle={{
          paddingVertical: (CONTAINER_HEIGHT - ITEM_HEIGHT) / 2,
        }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true },
        )}
        onMomentumScrollEnd={handleScrollEnd}
        scrollEventThrottle={16}
        maxToRenderPerBatch={10}
        windowSize={5}
        nestedScrollEnabled={true}
      />
    </View>
  );
};

interface RoutineTimePickerProps {
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  buttonClassName?: string;
}

export default function RoutineTimePicker({
  value,
  onValueChange,
  label,
  buttonClassName,
}: RoutineTimePickerProps) {
  const [showModal, setShowModal] = useState(false);

  const parseTime = (timeInput: any): { hour: number; minute: number } => {
    const defaultTime = { hour: 9, minute: 0 };

    if (typeof timeInput !== "string" || !timeInput) {
      return defaultTime;
    }

    const parts = timeInput.split(":");
    if (parts.length < 2) {
      return defaultTime;
    }

    const hour = parseInt(parts[0], 10);
    const minute = parseInt(parts[1], 10);

    return {
      hour: isNaN(hour) ? 9 : hour,
      minute: isNaN(minute) ? 0 : minute,
    };
  };

  const safeValue = typeof value === "string" && value ? value : "09:00";
  const { hour: initialHour, minute: initialMinute } = parseTime(safeValue);
  const [selectedHour, setSelectedHour] = useState(initialHour);
  const [selectedMinute, setSelectedMinute] = useState(initialMinute);

  useEffect(() => {
    const { hour, minute } = parseTime(safeValue);
    setSelectedHour(hour);
    setSelectedMinute(minute);
  }, [safeValue]);

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = Array.from({ length: 60 }, (_, i) => i);

  const formatDisplayTime = () => {
    const { hour, minute } = parseTime(safeValue);
    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minute.toString().padStart(2, "0")} ${period}`;
  };

  const handleConfirm = () => {
    const timeString = `${selectedHour.toString().padStart(2, "0")}:${selectedMinute.toString().padStart(2, "0")}`;
    onValueChange(timeString);
    setShowModal(false);
  };

  const handleCancel = () => {
    const { hour, minute } = parseTime(safeValue);
    setSelectedHour(hour);
    setSelectedMinute(minute);
    setShowModal(false);
  };

  return (
    <Box>
      <TouchableOpacity
        onPress={() => setShowModal(true)}
        className={
          buttonClassName ||
          "bg-[#2C2C2C] px-[16px] py-[10px] rounded-[12px] min-w-[100px] items-center"
        }>
        <Text className='text-white font-ndot text-[18px]'>
          {formatDisplayTime()}
        </Text>
        {label && (
          <Text className='text-white/50 font-ndot text-[10px] mt-1'>
            {label}
          </Text>
        )}
      </TouchableOpacity>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} size='md'>
        <ModalBackdrop />
        <ModalContent className='bg-[#161616] border-[#F20F0C] border-[1px]'>
          <View className='p-4 w-full'>
            <Text className='text-white font-ndot text-center text-lg mb-4'>
              Select Time
            </Text>
            <Box className='flex flex-row w-full justify-center items-center gap-2'>
              <WheelPicker
                items={hours}
                onValueChange={setSelectedHour}
                initialValue={selectedHour}
              />
              <Box className='flex justify-center items-center h-[150px]'>
                <Text className='text-white uppercase font-ndot text-[24px]'>
                  :
                </Text>
              </Box>
              <WheelPicker
                items={minutes}
                onValueChange={setSelectedMinute}
                initialValue={selectedMinute}
              />
            </Box>
          </View>
          <ModalFooter className='flex justify-between w-full gap-[25px]'>
            <Button
              variant='solid'
              className='text-white mr-3 bg-[#2C2C2C] px-[15px] py-[5px] w-full max-w-[106px]'
              onPress={handleCancel}>
              <ButtonText className='font-ndot'>Cancel</ButtonText>
            </Button>
            <Button
              variant='solid'
              className='text-white bg-[#F20F0C] px-[15px] py-[5px] w-full max-w-[106px]'
              onPress={handleConfirm}>
              <ButtonText className='font-ndot'>Confirm</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
