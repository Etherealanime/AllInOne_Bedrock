package org.slf4j;

/** Compile-check stub only. */
public final class LoggerFactory {
    private static final Logger NOOP = new Logger() {
        @Override
        public void info(String format, Object... arguments) {
        }

        @Override
        public void error(String format, Object... arguments) {
        }
    };

    private LoggerFactory() {
    }

    public static Logger getLogger(String name) {
        return NOOP;
    }
}
