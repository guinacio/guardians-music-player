import React from 'react';
import { usePlayerStore } from '../../store/usePlayerStore';
export const MixtapeShelf: React.FC = () => {
    const { loadMixtape, currentMixtape, mixtapes } = usePlayerStore();

    return (
        <div style={{
            position: 'absolute',
            bottom: '2rem',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: '1rem',
            zIndex: 10
        }}>
            {mixtapes.map((tape) => (
                <div
                    key={tape.id}
                    onClick={() => loadMixtape(tape)}
                    style={{
                        width: '120px',
                        height: '180px',
                        backgroundColor: tape.color,
                        borderRadius: '4px',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0.5rem',
                        boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
                        border: currentMixtape?.id === tape.id ? '2px solid #fff' : 'none',
                        transform: currentMixtape?.id === tape.id ? 'translateY(-10px)' : 'none',
                        transition: 'transform 0.2s'
                    }}
                >
                    <div style={{
                        width: '100%',
                        height: '60px',
                        backgroundColor: '#f4f1de',
                        marginBottom: '0.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center'
                    }}>
                        <span style={{
                            fontFamily: 'Courier Prime, monospace',
                            fontSize: '0.7rem',
                            color: '#1a1a1a',
                            fontWeight: 'bold'
                        }}>
                            {tape.title}
                        </span>
                    </div>
                </div>
            ))}
        </div>
    );
};
