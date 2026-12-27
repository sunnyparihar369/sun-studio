import { Config } from '@remotion/cli/config';

// Tuned for laptops with ~8 GB RAM (CPU rendering).
Config.setConcurrency(2);
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(90);
Config.setOverwriteOutput(true);
Config.setCodec('h264');
Config.setPixelFormat('yuv420p');
Config.setCrf(18);
