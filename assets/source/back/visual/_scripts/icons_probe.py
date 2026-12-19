import sys, time, urllib.request, urllib.error, os, json
V=sys.argv[1]
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
names='''computer_explorer computer recycle_bin_empty recycle_bin_full directory_closed directory_open directory_open_file_mydocs notepad notepad_file msie2 msie1 html network_normal_two_pcs network_drive network_internet_pcs cd_drive cd_audio_cd cd_drive_cd cd_audio_cd_a floppy_drive_3_5 floppy_drive_3_5_cool help_book_big help_book_cool help_question_mark msg_error msg_warning msg_information msg_question mail mailbox_world envelope_closed printer printer_shared loudspeaker_rays loudspeaker_sound clock time_and_date search_directory search_file_2 key_win key camera3 camera world world_network_directories modem modem_2 joystick mplayer mplayer2 media_player_file paint paint_file mspaint kodak_imaging brush shell32_3 shell32_4 computer_2 my_computer settings_gear settings_gear_cool desktop_old mouse keyboard monitor_computer defrag cd_drive_purple cd_drive_cd_2 cd_drive_4 cd_drive_5 cdplayer cdplayer_file cdplayer_cool cdplayer_cd bulb lightbulb_on_off smiley star star_cool wordpad write_file msn_butterfly msnmsgr aim buddy people users user_computer user_world conn_dialup_cool dial_up_connection phone_dial game_solitaire solitaire minesweeper_1 mine_1 winmine winmine_1 sndrec32 sndrec32_1 sound sound_file wav_file midi_file music cd_wave_file mmsys_1 mmsys_5 ndis ndis_2 hourglass hourglass_0 desktop explorer window_abc_0 windows folder_file_cool file_lines file_text file_gear file_find file_question video_file movie_file image_file image_gif dos_prompt console_prompt ms_dos msdos_prompt apps_0 programs directory_program_group directory_net_web directory_favorites directory_control_panel directory_fonts directory_printer directory_sound directory_dial_up_networking directory_network_cool directory_admin_tools directory_find directory_help directory_open_2 directory_closed_2 directory_closed_cool directory_closed_cool_2 directory_closed_cool_3 directory_closed_3 directory_closed_4 directory_closed_5 directory_closed_6 directory_open_4 directory_open_5 directory_open_cool directory_open_2 directory_open_3 directory_open_file_mydocs_2 directory_open_file_mydocs_3 directory_open_file_mydocs_4 directory_my_documents directory_cd directory_cd_2 directory_recycle directory_recycle_bin directory_recycle_empty directory_exe directory_net'''.split()
os.makedirs(V+'/_raw/icons',exist_ok=True)
found=[]; last=0
for n in names:
    for i in range(0,13):
        fn='%s-%d.png'%(n,i)
        d=time.time()-last
        if d<0.25: time.sleep(0.25-d)
        last=time.time()
        try:
            r=urllib.request.urlopen(urllib.request.Request('https://win98icons.alexmeub.com/icons/png/'+fn,headers={'User-Agent':UA}),timeout=20)
            data=r.read(); open(V+'/_raw/icons/'+fn,'wb').write(data); found.append(fn); print(fn,len(data),flush=True)
        except urllib.error.HTTPError as e: pass
        except Exception as e: print('err',fn,e)
